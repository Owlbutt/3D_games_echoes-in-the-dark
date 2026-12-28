import * as THREE from 'three';
import { createBounds, EXIT, atExit } from './maze.js';
import { makeScene } from './scene.js';
import { Player } from './player.js';
import { Cane } from './cane.js';
import { Echoes } from './echo.js';
import { trace } from './rays.js';
import { Sound } from './audio.js';

const $=id=>document.getElementById(id);
const canvas=$('view'), menu=$('menu'), hud=$('hud'), pause=$('pause'), win=$('win');
let renderer;
try {
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
} catch {
  $('error').hidden=false;
  $('error').textContent='無法啟用 WebGL。請使用支援 WebGL 的桌面瀏覽器。';
  $('start').disabled=true;
  throw new Error('WebGL unavailable');
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.75));
renderer.autoClear=false;
const boxes=createBounds();
const {scene,camera,world}=makeScene(boxes);
const player=new Player(camera,boxes), cane=new Cane(), echoes=new Echoes(scene,boxes), sound=new Sound();
const ambient=new THREE.HemisphereLight(0xd6e6ee,0x6d777c,0);
const light=new THREE.DirectionalLight(0xe6f3ff,0);
light.position.set(12,25,8); scene.add(ambient,light);
const litMaterials={
  concrete:new THREE.MeshStandardMaterial({color:0x728188,roughness:1}),
  wood:new THREE.MeshStandardMaterial({color:0x796e60,roughness:1}),
  metal:new THREE.MeshStandardMaterial({color:0x70858c,roughness:.55,metalness:.4})
};
let state='menu', mode='lock', last=0, stepAt=0, winAge=0, cursorTurn=0, cursorPitch=0, cursorReady=false;
function resize() {
  const w=window.innerWidth,h=window.innerHeight;
  renderer.setSize(w,h,false);
  camera.aspect=w/h; camera.updateProjectionMatrix(); cane.resize(w/h);
}
window.addEventListener('resize',resize); resize();
function showState(s) {
  state=s;
  menu.hidden=s!=='menu'; pause.hidden=s!=='pause'; win.hidden=s!=='win';
  hud.hidden=s!=='playing';
  if(s==='playing') hud.lastElementChild.textContent=mode==='cursor'?'ESC 暫停':'ESC 解除鎖定';
  if(s==='pause') $('pause-note').textContent=mode==='cursor'?'點擊繼續游標模式。':'點擊繼續，重新鎖定滑鼠。';
  if(s!=='playing') { player.keys.clear(); sound.quiet(); }
}
function reset() {
  player.reset(); echoes.clear(); cane.age=10; stepAt=0; winAge=0;
  ambient.intensity=0; light.intensity=0; scene.background.setHex(0);
  for(const m of world.children) m.material=world.userData.darkMaterial;
}
// Preserve the original black material for restarting after the exit sequence.
world.userData.darkMaterial=world.children[0].material;
function lock() {
  mode='lock';
  $('error').hidden=true;
  sound.start().catch(()=>{});
  try {
    const result=canvas.requestPointerLock();
    if(result && typeof result.catch==='function') result.catch(lockFailed);
  } catch { lockFailed(); }
}
function lockFailed() {
  if(document.pointerLockElement===canvas) return;
  $('fallback').hidden=false;
  if(state==='pause') {
    $('error').textContent='無法鎖定滑鼠。可返回開始畫面使用游標模式。';
    $('error').hidden=false;
  }
}
$('start').addEventListener('click',()=>{ reset(); lock(); });
function cursorStart() {
  mode='cursor'; cursorTurn=0; cursorPitch=0; cursorReady=false;
  sound.start().catch(()=>{}); $('error').hidden=true; showState('playing'); last=0;
}
$('cursor-start').addEventListener('click',cursorStart);
$('resume').addEventListener('click',()=>mode==='cursor'?cursorStart():lock());
function restart() {
  reset();
  if(document.pointerLockElement===canvas) showState('playing');
  else showState('menu');
}
$('restart').addEventListener('click',restart);
$('restart-pause').addEventListener('click',()=>{ reset(); mode='lock'; $('error').hidden=true; showState('menu'); });
$('sound').addEventListener('click',()=>{
  const on=sound.toggle();
  $('sound').setAttribute('aria-pressed',String(on));
  $('sound-label').textContent=on?'聲音開啟':'聲音關閉';
});
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===canvas) {
    showState('playing'); last=0;
  } else if(state==='playing') showState('pause');
});
document.addEventListener('pointerlockerror',lockFailed);
document.addEventListener('mousemove',e=>{
  if(state==='playing' && document.pointerLockElement===canvas) player.look(e.movementX,e.movementY);
  else if(state==='playing' && mode==='cursor') {
    if(cursorReady) player.look(Math.max(-60,Math.min(60,e.movementX)),Math.max(-60,Math.min(60,e.movementY)));
    cursorReady=true;
    const x=e.clientX/window.innerWidth, y=e.clientY/window.innerHeight;
    cursorTurn=x<.1 ? -1 : x>.9 ? 1 : 0;
    cursorPitch=y<.08 ? -1 : y>.92 ? 1 : 0;
  }
});
document.addEventListener('keydown',e=>{
  if(state==='playing' && mode==='cursor' && e.code==='Escape') {
    showState('pause'); cursorTurn=0; cursorPitch=0; return;
  }
  if(state==='playing' && ['KeyW','KeyA','KeyS','KeyD'].includes(e.code)) {
    e.preventDefault(); player.keys.add(e.code);
  }
});
document.addEventListener('keyup',e=>player.keys.delete(e.code));
window.addEventListener('blur',()=>player.keys.clear());
document.addEventListener('visibilitychange',()=>{ if(document.hidden) player.keys.clear(); });
document.addEventListener('mousedown',e=>{
  if(e.button!==0 || state!=='playing' || (mode!=='cursor' && document.pointerLockElement!==canvas) || !cane.swing()) return;
  sound.swing(player.position);
  echoes.emit(player.position);
  // Locate a nearby surface in the direction of the sweep for a spatial tap.
  const p=player.position, a=player.yaw;
  let hit=null, ray=null;
  for(const offset of [-.8,-.4,0,.4,.8]) {
    const angle=a+offset, dir=[-Math.sin(angle),-.12,-Math.cos(angle)];
    const len=Math.hypot(...dir); for(let i=0;i<3;i++) dir[i]/=len;
    const h=trace([p.x,1.15,p.z],dir,boxes,5);
    if(h.id>=0 && (!hit || h.distance<hit.distance)) { hit=h; ray=dir; }
  }
  if(hit) sound.tap([p.x+ray[0]*hit.distance,1.15+ray[1]*hit.distance,p.z+ray[2]*hit.distance],
    hit.material,.035+hit.distance*.012);
});
function beginWin() {
  showState('ending');
  for(let i=0;i<world.children.length;i++) {
    world.children[i].material=litMaterials[boxes[i]?.material || 'concrete'];
  }
  echoes.clear(); winAge=0;
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt=last ? Math.min(.05,(now-last)/1000) : 0;
  last=now;
  if(state==='playing') {
    if(mode==='cursor') player.look(cursorTurn*220*dt,cursorPitch*140*dt);
    player.update(dt); cane.update(dt); echoes.update(dt); sound.update(player,EXIT);
    if(player.walk-stepAt>.78) { stepAt=player.walk; sound.foot(player.position); }
    if(atExit(player.position)) beginWin();
  } else if(state==='ending') {
    winAge+=dt;
    const t=Math.min(1,winAge/2);
    ambient.intensity=t*2; light.intensity=t*2;
    scene.background.setRGB(.14*t,.19*t,.22*t);
    if(t>=1) {
      showState('win');
      if(document.pointerLockElement===canvas) document.exitPointerLock();
    }
  }
  cane.update(state==='playing'?0:dt);
  renderer.clear();
  renderer.render(scene,camera);
  if(state==='playing') {
    renderer.clearDepth();
    renderer.render(cane.scene,cane.camera);
  }
}
requestAnimationFrame(frame);

import * as THREE from 'three';
import { trace } from './rays.js';
export const RANGE = 12, SPREAD = .5, HOLD = 2, FADE = 1;
const vertex = `
  varying vec3 p;
  varying vec3 tint;
  attribute vec3 surfaceTint;
  attribute vec3 surfaceNormal;
  attribute float edgeDistance;
  varying vec3 n;
  varying float edge;
  void main() {
    p = position; tint = surfaceTint; n = surfaceNormal; edge = edgeDistance;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`;
const fragment = `
  uniform vec3 source;
  uniform float age;
  varying vec3 p;
  varying vec3 tint;
  varying vec3 n;
  varying float edge;
  void main() {
    float arrival = length(p-source) / 24.;
    float elapsed = age-arrival;
    if (elapsed < 0.) discard;
    float life = 1.-smoothstep(2.,3.,elapsed);
    // A fine spatial grid makes depth and corners readable without ambient light.
    vec3 q = p * 3.5;
    vec3 w = max(fwidth(q), vec3(.001));
    vec3 g = abs(fract(q-.5)-.5)/w;
    g += abs(n)*1000.;
    float line = 1.-min(min(g.x,g.y),g.z);
    line = clamp(line,0.,1.);
    float front = 1.-smoothstep(0.,.12,elapsed);
    float scan = .82 + .18*sin(p.y*24. + p.z*4.);
    float rim = 1.-smoothstep(.015,.075,edge);
    float alpha = life * (.10 + .27*line + .42*front + .38*rim) * scan;
    gl_FragColor = vec4(tint * (1.+front*.5), alpha);
  }`;
const pointVertex = `
  uniform float age;
  uniform vec3 source;
  varying float alpha;
  void main() {
    float delta = length(position-source) - age*24.;
    alpha = (1.-smoothstep(.025,.32,abs(delta))) * (1.-smoothstep(.45,.55,age));
    vec4 mv = modelViewMatrix * vec4(position,1.);
    gl_PointSize = clamp(12./max(1.,-mv.z),1.,5.);
    gl_Position = projectionMatrix * mv;
  }`;
const pointFragment = `
  varying float alpha;
  void main() {
    float d=length(gl_PointCoord-.5);
    gl_FragColor=vec4(.69,.85,.94,alpha*(1.-smoothstep(.18,.5,d))*.65);
  }`;
export class Echoes {
  constructor(scene, boxes) { this.scene=scene; this.boxes=boxes; this.pulses=[]; }
  emit(position) {
    const origin=[position.x,1.45,position.z];
    const cols=256, rows=96, count=cols*(rows+1);
    const points=new Float32Array(count*3), ids=new Int32Array(count).fill(-1);
    const axes=new Uint8Array(count), signs=new Int8Array(count);
    const tints=new Float32Array(count*3);
    const normals=new Float32Array(count*3);
    const edges=new Float32Array(count).fill(10);
    const motes=[];
    for (let y=0;y<=rows;y++) {
      const pitch=-Math.PI/2 + Math.PI*y/rows;
      const cp=Math.cos(pitch), sp=Math.sin(pitch);
      for (let x=0;x<cols;x++) {
        const i=y*cols+x, a=x*Math.PI*2/cols;
        const dir=[Math.sin(a)*cp,sp,Math.cos(a)*cp];
        const hit=trace(origin,dir,this.boxes,RANGE);
        ids[i]=hit.id; axes[i]=hit.axis; signs[i]=hit.sign;
        normals[i*3+hit.axis]=hit.sign;
        const d=Math.max(0,hit.distance-.012);
        for (let k=0;k<3;k++) points[i*3+k]=origin[k]+dir[k]*d;
        if(hit.id>=0 && hit.id<this.boxes.length) {
          const box=this.boxes[hit.id];
          for(let k=0;k<3;k++) if(k!==hit.axis) {
            const v=points[i*3+k];
            edges[i]=Math.min(edges[i],Math.max(0,Math.min(v-box.min[k],box.max[k]-v)));
          }
        }
        const c=hit.material==='wood' ? [.65,.63,.58] : hit.material==='metal' ? [.58,.76,.83] : [.59,.75,.81];
        const shade=hit.axis===1 ? .85 : hit.axis===0 ? .88 : 1;
        for(let k=0;k<3;k++) tints[i*3+k]=c[k]*shade;
        // Sparse samples along unobstructed rays form a volumetric wave front.
        if (i%7===0) {
          for(let r=.35;r<d;r+=.35)
            motes.push(origin[0]+dir[0]*r,origin[1]+dir[1]*r,origin[2]+dir[2]*r);
        }
      }
    }
    const indices=[];
    const edge=(a,b) => ids[a]>=0 && ids[a]===ids[b] && axes[a]===axes[b] && signs[a]===signs[b] &&
      Math.hypot(points[a*3]-points[b*3],points[a*3+1]-points[b*3+1],points[a*3+2]-points[b*3+2])<1.5;
    for(let y=0;y<rows;y++) for(let x=0;x<cols;x++) {
      const a=y*cols+x, b=y*cols+(x+1)%cols, c=a+cols, d=b+cols;
      if(edge(a,b)&&edge(a,c)&&edge(b,c)) indices.push(a,b,c);
      if(edge(b,d)&&edge(c,d)&&edge(b,c)) indices.push(b,d,c);
    }
    const uniforms={source:{value:new THREE.Vector3(...origin)},age:{value:0}};
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(points,3));
    geo.setAttribute('surfaceTint',new THREE.BufferAttribute(tints,3));
    geo.setAttribute('surfaceNormal',new THREE.BufferAttribute(normals,3));
    geo.setAttribute('edgeDistance',new THREE.BufferAttribute(edges,1));
    geo.setIndex(indices);
    const mat=new THREE.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
    const surface=new THREE.Mesh(geo,mat);
    surface.frustumCulled=false;
    const pg=new THREE.BufferGeometry();
    pg.setAttribute('position',new THREE.Float32BufferAttribute(motes,3));
    const pm=new THREE.ShaderMaterial({uniforms,vertexShader:pointVertex,fragmentShader:pointFragment,
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
    const wave=new THREE.Points(pg,pm);
    const group=new THREE.Group(); group.add(surface,wave); this.scene.add(group);
    this.pulses.push({group,uniforms,age:0});
    if(this.pulses.length>7) this.remove(this.pulses.shift());
  }
  remove(p) {
    this.scene.remove(p.group);
    for(const m of p.group.children) { m.geometry.dispose(); m.material.dispose(); }
  }
  update(dt) {
    for(let i=this.pulses.length-1;i>=0;i--) {
      const p=this.pulses[i]; p.age+=dt; p.uniforms.age.value=p.age;
      if(p.age>SPREAD+HOLD+FADE) { this.remove(p); this.pulses.splice(i,1); }
    }
  }
  clear() { for(const p of this.pulses) this.remove(p); this.pulses=[]; }
}

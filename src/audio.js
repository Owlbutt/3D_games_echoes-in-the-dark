export function windLevel(distance) { return Math.max(0,1-distance/20)*.35; }
export class Sound {
  constructor() { this.ctx=null; this.enabled=true; this.wind=null; }
  async start() {
    if (!this.ctx) {
      const C=window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      const c=this.ctx=new C();
      this.master=c.createGain(); this.master.gain.value=this.enabled ? .48 : 0;
      this.master.connect(c.destination);
      this.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
      const data=this.noise.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      this.reverb=c.createConvolver();
      const ir=c.createBuffer(2,Math.floor(c.sampleRate*1.2),c.sampleRate);
      for(let ch=0;ch<2;ch++) {
        const d=ir.getChannelData(ch);
        for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3)*.32;
      }
      this.reverb.buffer=ir;
      const wet=c.createGain(); wet.gain.value=.28;
      this.reverb.connect(wet); wet.connect(this.master);
      const src=c.createBufferSource(); src.buffer=this.noise; src.loop=true;
      const filter=c.createBiquadFilter(); filter.type='bandpass'; filter.frequency.value=540; filter.Q.value=.6;
      const gain=c.createGain(); gain.gain.value=0;
      const pan=c.createPanner(); pan.panningModel='HRTF'; pan.distanceModel='inverse'; pan.refDistance=2;
      src.connect(filter); filter.connect(gain); gain.connect(pan); pan.connect(this.master);
      src.start(); this.wind={src,gain,pan};
    }
    if(this.ctx.state==='suspended') await this.ctx.resume();
  }
  toggle() {
    this.enabled=!this.enabled;
    if(this.ctx) this.master.gain.setTargetAtTime(this.enabled?.48:0,this.ctx.currentTime,.05);
    return this.enabled;
  }
  place(node,x,y,z,time) {
    if(node.positionX) {
      node.positionX.setValueAtTime(x,time); node.positionY.setValueAtTime(y,time); node.positionZ.setValueAtTime(z,time);
    } else node.setPosition(x,y,z);
  }
  voice({position,frequency=600,duration=.15,volume=.2,type='noise',delay=0}) {
    if(!this.ctx || !this.enabled) return;
    const c=this.ctx, t=c.currentTime+delay;
    let src;
    if(type==='noise') { src=c.createBufferSource(); src.buffer=this.noise; }
    else { src=c.createOscillator(); src.type=type; src.frequency.setValueAtTime(frequency,t); src.frequency.exponentialRampToValueAtTime(Math.max(40,frequency*.55),t+duration); }
    const filter=c.createBiquadFilter(); filter.type='bandpass'; filter.frequency.value=frequency; filter.Q.value=.8;
    const env=c.createGain(); env.gain.setValueAtTime(.0001,t);
    env.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),t+.012);
    env.gain.exponentialRampToValueAtTime(.0001,t+duration);
    const pan=c.createPanner(); pan.panningModel='HRTF'; pan.refDistance=2; pan.rolloffFactor=1;
    this.place(pan,...position,t);
    src.connect(filter); filter.connect(env); env.connect(pan); pan.connect(this.master); pan.connect(this.reverb);
    src.onended=()=>{ src.disconnect(); filter.disconnect(); env.disconnect(); pan.disconnect(); };
    src.start(t); src.stop(t+duration+.02);
  }
  swing(p) { this.voice({position:[p.x,1.2,p.z],frequency:1150,duration:.24,volume:.14}); }
  foot(p) {
    this.voice({position:[p.x,.08,p.z],frequency:150+Math.random()*45,duration:.13,volume:.26});
    this.voice({position:[p.x,.08,p.z],frequency:650,duration:.07,volume:.07});
  }
  tap(point,material,delay) {
    const f=material==='metal'?1900:material==='wood'?520:950;
    this.voice({position:point,frequency:f,duration:material==='metal'?.26:.12,volume:.3,delay});
    this.voice({position:point,frequency:f*.6,duration:.16,volume:.09,type:'sine',delay});
  }
  update(player,exit) {
    if(!this.ctx) return;
    const c=this.ctx, t=c.currentTime, l=c.listener, p=player.position;
    const f=[-Math.sin(player.yaw)*Math.cos(player.pitch),Math.sin(player.pitch),-Math.cos(player.yaw)*Math.cos(player.pitch)];
    const u=[Math.sin(player.yaw)*Math.sin(player.pitch),Math.cos(player.pitch),Math.cos(player.yaw)*Math.sin(player.pitch)];
    if(l.positionX) {
      for(const [param,v] of [[l.positionX,p.x],[l.positionY,1.62],[l.positionZ,p.z],
        [l.forwardX,f[0]],[l.forwardY,f[1]],[l.forwardZ,f[2]],[l.upX,u[0]],[l.upY,u[1]],[l.upZ,u[2]]])
        param.setTargetAtTime(v,t,.025);
    } else { l.setPosition(p.x,1.62,p.z); l.setOrientation(...f,...u); }
    const distance=Math.hypot(p.x-exit.x,p.z-exit.z);
    this.wind.gain.gain.setTargetAtTime(windLevel(distance),t,.15);
    this.place(this.wind.pan,exit.x,1.4,exit.z,t);
  }
  quiet() { if(this.ctx && this.wind) this.wind.gain.gain.setTargetAtTime(0,this.ctx.currentTime,.1); }
}

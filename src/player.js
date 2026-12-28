import { START } from './maze.js';
import { move } from './physics.js';
export class Player {
  constructor(camera, boxes) {
    this.camera = camera;
    this.boxes = boxes;
    this.keys = new Set();
    this.reset();
  }
  reset() {
    this.position = { ...START };
    this.yaw = -Math.PI / 2;
    this.pitch = 0;
    this.keys.clear();
    this.walk = 0;
    this.sync();
  }
  look(dx, dy) {
    this.yaw -= dx * .0021;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * .0021));
  }
  update(dt) {
    const k = this.keys;
    let f = Number(k.has('KeyW')) - Number(k.has('KeyS'));
    let s = Number(k.has('KeyD')) - Number(k.has('KeyA'));
    const n = Math.hypot(f, s);
    if (n) {
      f /= n; s /= n;
      const v = 2.65 * dt, a = this.yaw;
      const oldX = this.position.x, oldZ = this.position.z;
      move(this.position, (-Math.sin(a) * f + Math.cos(a) * s) * v,
        (-Math.cos(a) * f - Math.sin(a) * s) * v, this.boxes);
      this.walk += Math.hypot(this.position.x - oldX, this.position.z - oldZ);
    }
    this.sync();
  }
  sync() {
    this.camera.position.set(this.position.x, 1.62, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}

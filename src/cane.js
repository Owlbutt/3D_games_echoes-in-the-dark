import * as THREE from 'three';
export class Cane {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, .01, 10);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.age = 10;
    const white = new THREE.MeshStandardMaterial({color:0xe5e8e8, roughness:.55, emissive:0x15191a});
    const rubber = new THREE.MeshStandardMaterial({color:0x272a2d, roughness:.9});
    const red = new THREE.MeshStandardMaterial({color:0x9b3935, roughness:.6, emissive:0x100302});
    // Local +Y runs from the handle toward the tip.
    const shaft = new THREE.Group();
    this.root.add(shaft);
    const segment = (y, length, radius, material) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 10), material);
      m.position.y = y + length / 2;
      shaft.add(m);
    };
    segment(0, .22, .024, rubber);
    segment(.22, .83, .012, white);
    segment(1.05, .19, .013, red);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.029, 10, 8), white);
    tip.position.y = 1.25;
    shaft.add(tip);
    shaft.rotation.z = .48;
    this.scene.add(new THREE.HemisphereLight(0xdce8ed, 0x303238, 1.5));
    const light = new THREE.DirectionalLight(0xffffff, 1.5);
    light.position.set(1, 2, 3);
    this.scene.add(light);
  }
  swing() {
    if (this.age < .5) return false;
    this.age = 0;
    return true;
  }
  update(dt) {
    this.age += dt;
    const t = Math.min(this.age / .5, 1);
    const arc = Math.sin(Math.PI * t);
    this.root.position.set(.67 - .94 * arc, -1.57 + .28 * arc, -1.65);
    this.root.rotation.z = .02 + 1.05 * arc;
    this.root.rotation.y = -.12 + .35 * arc;
  }
  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}

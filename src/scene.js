import * as THREE from 'three';
import { CELL, HEIGHT, MAP } from './maze.js';
export function makeScene(boxes) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(72, 1, .05, 110);
  camera.rotation.order = 'YXZ';
  // Black unlit materials ensure the world never emits light in darkness.
  const dark = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const world = new THREE.Group();
  scene.add(world);
  for (const b of boxes) {
    const size = b.max.map((v, i) => v - b.min[i]);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), dark);
    mesh.position.set(...b.min.map((v, i) => v + size[i] / 2));
    world.add(mesh);
  }
  const width = MAP[0].length * CELL, depth = MAP.length * CELL;
  for (const y of [-.05, HEIGHT + .05]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, .1, depth), dark);
    mesh.position.set(width / 2, y, depth / 2);
    world.add(mesh);
  }
  return { scene, camera, world, dark };
}

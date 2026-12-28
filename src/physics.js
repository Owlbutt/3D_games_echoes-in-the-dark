export const RADIUS = .28;
export function blocked(x, z, boxes, radius = RADIUS) {
  for (const b of boxes) {
    if (b.min[1] >= 1.7 || b.max[1] <= 0) continue;
    const dx = x - Math.max(b.min[0], Math.min(x, b.max[0]));
    const dz = z - Math.max(b.min[2], Math.min(z, b.max[2]));
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}
export function move(position, dx, dz, boxes) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .12));
  for (let i = 0; i < steps; i++) {
    if (!blocked(position.x + dx / steps, position.z, boxes)) position.x += dx / steps;
    if (!blocked(position.x, position.z + dz / steps, boxes)) position.z += dz / steps;
  }
}

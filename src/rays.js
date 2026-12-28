import { HEIGHT, CELL, MAP } from './maze.js';
// Return only the nearest surface. Boxes, floor and ceiling share one coordinate system.
export function trace(origin, dir, boxes, limit = 12) {
  let best = limit, id = -1, axis = 1, sign = 1, material = 'concrete';
  const width = MAP[0].length * CELL, depth = MAP.length * CELL;
  if (Math.abs(dir[1]) > 1e-8) {
    const y = dir[1] > 0 ? HEIGHT : 0;
    const t = (y - origin[1]) / dir[1];
    const x = origin[0] + dir[0]*t, z = origin[2] + dir[2]*t;
    if (t > 0 && t < best && x >= 0 && x <= width && z >= 0 && z <= depth) {
      best=t; id=boxes.length + (y === 0 ? 0 : 1); axis=1;
      sign=dir[1] > 0 ? -1 : 1; material='floor';
    }
  }
  for (let i=0;i<boxes.length;i++) {
    const b=boxes[i];
    let near=-Infinity, far=Infinity, hitAxis=0, hitSign=1;
    for (let a=0;a<3;a++) {
      const d=dir[a], o=origin[a];
      if (Math.abs(d)<1e-9) {
        if (o<b.min[a] || o>b.max[a]) { far=-Infinity; break; }
        continue;
      }
      let t1=(b.min[a]-o)/d, t2=(b.max[a]-o)/d;
      const s=d>0 ? -1 : 1;
      if (t1>t2) { const tmp=t1; t1=t2; t2=tmp; }
      if (t1>near) { near=t1; hitAxis=a; hitSign=s; }
      if (t2<far) far=t2;
      if (near>far || near>=best) break;
    }
    if (near>1e-5 && near<=far && near<best) {
      best=near; id=i; axis=hitAxis; sign=hitSign; material=b.material;
    }
  }
  return { distance:best, id, axis, sign, material };
}

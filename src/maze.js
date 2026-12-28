export const CELL = 3.2;
export const HEIGHT = 3.5;
export const MAP = [
  '#######################',
  '#....##################',
  '#........###......#####',
  '#....###.###.####.#####',
  '#....###.#...####.#####',
  '##.#####.....###......#',
  '##.#####.#...###.####.#',
  '##.#####.#######.#....#',
  '##..........#....#.##.#',
  '######.####.#.####....#',
  '######.####...####.####',
  '######.#####...###.####',
  '###....##......###.####',
  '###.##.##.##...###....#',
  '###.##.##.####.....##.#',
  '###.##....####.####...#',
  '###...................#',
  '##################....#',
  '#######################'
];
export const START = { x: 2.5 * CELL, z: 2.5 * CELL };
export const EXIT = { x: 21.65 * CELL, z: 16.5 * CELL };
export function atExit(p) { return Math.hypot(p.x-EXIT.x,p.z-EXIT.z)<.85; }
export function solid(x, z) {
  return z < 0 || z >= MAP.length || x < 0 || x >= MAP[0].length || MAP[z][x] === '#';
}
// Bounds are in world coordinates. The same boxes drive rendering, collision and echoes.
export function createBounds() {
  const boxes = [];
  const add = (x, y, z, w, h, d, material) => boxes.push({
    min: [x, y, z], max: [x + w, y + h, z + d], material
  });
  for (let z = 0; z < MAP.length; z++) {
    for (let x = 0; x < MAP[0].length;) {
      if (!solid(x, z)) { x++; continue; }
      const first = x;
      while (x < MAP[0].length && solid(x, z)) x++;
      add(first * CELL, 0, z * CELL, (x - first) * CELL, HEIGHT, CELL, 'concrete');
    }
  }
  // Furniture is placed inside rooms, leaving a clear passage around each piece.
  for (const [x, z, w, h, d, mat] of [
    [3.7, 1.35, 1.2, .85, .65, 'wood'],
    [10.6, 4.35, .75, 1.1, .75, 'metal'],
    [12.25, 11.4, 1.0, .8, .7, 'wood'],
    [14.1, 12.2, .55, 1.35, .7, 'metal'],
    [19.4, 15.4, .75, .9, .75, 'wood']
  ]) add(x * CELL, 0, z * CELL, w, h, d, mat);
  // A steel exit door set into the end wall of the final room.
  add(22 * CELL - .09, 0, 16.5 * CELL - .85, .09, 2.65, 1.7, 'metal');
  return boxes;
}

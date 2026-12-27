// Which tower of the deadline skyline a finger touched. The shapes come from the website's deadlineSkyline.
import { box, UNIT_H } from '@web/features/exams/deadlineSkyline';

const corners = (points) => points.split(' ').map((p) => p.split(',').map(Number));
function inside([x, y], shape) {
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i, i += 1) {
    const [ax, ay] = shape[i];
    const [bx, by] = shape[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}
const NEAR = 22; // a finger is wider than a tower
// (x, y) in the drawing's own units. cells are back to front, so the last one that is hit is the one in front.
export function towerAt(cells, x, y) {
  const towers = cells.filter((c) => c.list.length).map((c) => ({ c, b: box(c.w, c.d, 0, c.list.length * UNIT_H) }));
  const hit = towers.filter(({ b }) => [b.top, b.left, b.right].some((s) => inside([x, y], corners(s)))).pop();
  if (hit) return hit.c;
  const far = ({ b }) => { const p = corners(b.top); return Math.hypot(x - (p[0][0] + p[2][0]) / 2, y - (p[0][1] + p[2][1]) / 2); };
  const near = towers.map((t) => ({ c: t.c, far: far(t) })).filter((t) => t.far <= NEAR).sort((a, b) => a.far - b.far)[0];
  return near ? near.c : null;
}

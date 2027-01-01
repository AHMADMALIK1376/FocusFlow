// Which tower of a 3D chart a finger touched.
export const corners = (points) => points.split(' ').map((p) => p.split(',').map(Number)); // "1,2 3,4" to pairs
function inside(x, y, shape) {
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i, i += 1) {
    const [ax, ay] = shape[i];
    const [bx, by] = shape[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}
// Where a tap was, from the corner of what was tapped. A browser, used only to look at the app while building it, has other names for it.
export const touchAt = ({ nativeEvent: n }) => [n.locationX ?? n.offsetX, n.locationY ?? n.offsetY];
// towers: [{ top, left, right }], each side four [x, y] corners, back to front, so the last one hit is the one in
// front. When none is hit, the one whose top is nearest, within `near`: a finger is wider than a tower.
export function towerAt(towers, x, y, near) {
  const hit = towers.filter((t) => [t.top, t.left, t.right].some((s) => inside(x, y, s))).pop();
  if (hit) return hit;
  const far = (t) => Math.hypot(x - (t.top[0][0] + t.top[2][0]) / 2, y - (t.top[0][1] + t.top[2][1]) / 2);
  const best = towers.map((t) => [far(t), t]).filter(([d]) => d <= near).sort((a, b) => a[0] - b[0])[0];
  return best ? best[1] : null;
}

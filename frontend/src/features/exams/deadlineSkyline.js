// The shapes and rules of the deadline skyline (the 3D towers on the Exams page), without any drawing, so the
// website and the Android app build the same picture. One tower per day, a block per exam or deadline.

export const WEEK = { x: 16.5, y: 6.6 };   // one step along the week axis
export const DAY = { x: -13.5, y: 7.4 };   // one step along the weekday axis
export const UNIT_H = 16;                  // px per item
export const BASE_H = 3;                   // empty days are a thin slab
const TILE = 0.7; // leave clear gaps between day tiles
const PAD = 26;
// Fewer weeks on a phone so the towers stay big enough to tap.
export const RANGE = { wide: [4, 18], narrow: [2, 10] };
export const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];
export const EMPTY = [236, 228, 214]; // cream clay slab

// Soft clay palette (coral, peach, sun, powder blue, sage, mint, mocha).
export const TYPE_COLORS = {
  Exam: [236, 112, 109],
  Test: [244, 160, 122],
  Quiz: [245, 200, 66],
  Assignment: [126, 172, 226],
  Project: [128, 196, 156],
  Submission: [112, 196, 196],
  Deadline: [200, 170, 130],
};
export const TYPE_ORDER = Object.keys(TYPE_COLORS);
export const colorOf = (type) => TYPE_COLORS[type] || TYPE_COLORS.Deadline;
export const shade = (rgb, k, alpha = 1) => `rgba(${rgb.map((c) => Math.round(c * k)).join(",")},${alpha})`;

export const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const pt = (p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;

// One box from height z0 to z1 on cell (w, d): right side, left side, top.
export function box(w, d, z0, z1) {
  const inset = (1 - TILE) / 2;
  const at = (a, b, z) => ({ x: (w + a) * WEEK.x + (d + b) * DAY.x, y: (w + a) * WEEK.y + (d + b) * DAY.y - z });
  const lo = inset, hi = inset + TILE;
  const A = (z) => at(lo, lo, z), B = (z) => at(hi, lo, z), C = (z) => at(hi, hi, z), D = (z) => at(lo, hi, z);
  return {
    top: [A(z1), B(z1), C(z1), D(z1)].map(pt).join(" "),
    right: [B(z0), C(z0), C(z1), B(z1)].map(pt).join(" "),
    left: [D(z0), C(z0), C(z1), D(z1)].map(pt).join(" "),
    anchor: C(z1),
  };
}

// items: exams and deadlines ({ id, date, type, isDone }). Every day from weeksBack ago to weeksAhead from now, back to front.
export function deadlineSkyline(items, now, [weeksBack, weeksAhead]) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(today);
  start.setDate(today.getDate() - today.getDay() - weeksBack * 7); // a Sunday
  const byDate = {};
  for (const it of items || []) (byDate[it.date] = byDate[it.date] || []).push(it);

  const out = [];
  const ticks = [];
  const tally = {};
  for (let w = 0; w < weeksBack + weeksAhead; w++) {
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      if (date.getDate() === 1 || (w === 0 && d === 0)) ticks.push({ w, label: date.toLocaleString("default", { month: "short" }) });
      const list = (byDate[keyOf(date)] || []).slice().sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));
      list.forEach((it) => { tally[it.type] = (tally[it.type] || 0) + 1; });
      out.push({ w, d, date, list, isToday: date.getTime() === today.getTime(), isPast: date < today });
    }
  }
  // Back-to-front so nearer towers overlap farther ones.
  out.sort((a, b) => a.w + a.d - (b.w + b.d) || a.d - b.d);

  // Bounds from every cell's footprint plus the tallest tower.
  const tallest = Math.max(BASE_H, ...out.map((c) => c.list.length * UNIT_H));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const c of out) {
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const x = (c.w + a) * WEEK.x + (c.d + b) * DAY.x;
      const y = (c.w + a) * WEEK.y + (c.d + b) * DAY.y;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y - tallest); maxY = Math.max(maxY, y);
    }
  }
  // Drop the opening month label if the next month starts within 2 weeks (they'd overlap).
  if (ticks.length > 1 && ticks[0].w === 0 && ticks[1].w <= 2) ticks.shift();
  return { cells: out, bounds: { minX: minX - PAD - 14, minY: minY - PAD, w: maxX - minX + PAD * 2 + 14, h: maxY - minY + PAD * 2 }, monthTicks: ticks, counts: tally };
}

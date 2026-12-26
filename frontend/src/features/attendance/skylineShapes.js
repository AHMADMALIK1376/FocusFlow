// The dashboard's attendance skyline as shapes, ready to draw. Shared by the web card and the Android app's home page.
import { termWindow, computeStreaks } from "./skylineRules";
import { levelForCount } from "./skylinePaint";

const DAYS = 7;
const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];
// One week and one day step on screen, and the tile size inside its cell.
const WEEK = [23, 6.2];
const DAY = [-14, 7.2];
const TILE = 0.72;
const BASE_H = 3;
const MAX_TOWER = 58; // the tallest tower never grows past this, however busy the day
const PAD = 6;

function toLocalKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// The term's towers as polygons, ready to draw back to front, plus the labels and the
// viewBox that fits them. Pure, so it can be tested without a browser.
export function buildSkyline(byDate, year, today = new Date()) {
  const now = new Date(today);
  now.setHours(0, 0, 0, 0);
  const jan1 = new Date(year, 0, 1);
  const firstSunday = new Date(jan1);
  firstSunday.setDate(jan1.getDate() - jan1.getDay());
  const dec31 = new Date(year, 11, 31);
  const lastSaturday = new Date(dec31);
  lastSaturday.setDate(dec31.getDate() + (6 - dec31.getDay()));
  const totalWeeks = Math.round((lastSaturday - firstSunday) / (7 * 86400000)) + 1;

  const cells = [];
  const weekHasClass = new Array(totalWeeks).fill(false);
  const classDays = [];
  let total = 0;
  let busiest = { attended: 0, date: null };
  for (let w = 0; w < totalWeeks; w++) {
    for (let d = 0; d < DAYS; d++) {
      const date = new Date(firstSunday);
      date.setDate(firstSunday.getDate() + w * 7 + d);
      if (date.getFullYear() !== year) continue;
      const rec = date > now ? null : byDate[toLocalKey(date)];
      const attended = rec ? (rec.present || 0) + (rec.late || 0) : 0;
      if (rec) {
        weekHasClass[w] = true;
        classDays.push({ date, attended });
        total += attended;
        if (attended > busiest.attended) busiest = { attended, date };
      }
      cells.push({ w, d, date, key: toLocalKey(date), attended, hasClass: Boolean(rec) });
    }
  }

  const win = termWindow(weekHasClass);
  const shown = cells.filter((c) => c.w >= win.start && c.w < win.end);
  const maxN = Math.max(1, ...shown.map((c) => c.attended));
  const unit = Math.min(15, (MAX_TOWER - BASE_H) / maxN);
  const at = (w, d) => [w * WEEK[0] + d * DAY[0], w * WEEK[1] + d * DAY[1]];
  const m = (1 - TILE) / 2;
  const xs = [];
  const ys = [];
  const tallest = maxN * unit + BASE_H;
  const towers = shown.map((c) => {
    const w = c.w - win.start;
    const h = c.attended * unit + BASE_H;
    const [x0, y0] = at(w + m, c.d + m);
    const a = [WEEK[0] * TILE, WEEK[1] * TILE];
    const b = [DAY[0] * TILE, DAY[1] * TILE];
    const p00 = [x0, y0];
    const p10 = [x0 + a[0], y0 + a[1]];
    const p01 = [x0 + b[0], y0 + b[1]];
    const p11 = [x0 + a[0] + b[0], y0 + a[1] + b[1]];
    const up = (p) => [p[0], p[1] - h];
    const pts = (list) => list.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    [up(p00), up(p10), up(p11), up(p01), p10, p11, p01].forEach(([x, y]) => { xs.push(x); ys.push(y); });
    return {
      ...c,
      order: w + c.d,
      level: c.hasClass ? levelForCount(c.attended) : 0,
      top: pts([up(p00), up(p10), up(p11), up(p01)]),
      right: pts([p10, p11, up(p11), up(p10)]),
      left: pts([p01, p11, up(p11), up(p01)]),
    };
  }).sort((p, q) => p.order - q.order || p.w - q.w);

  // Months along the back edge, weekdays down the left edge.
  const months = [];
  for (let w = win.start; w < win.end; w++) {
    const ws = new Date(firstSunday);
    ws.setDate(firstSunday.getDate() + w * 7);
    if (ws.getDate() <= 7 && ws.getFullYear() === year) {
      // Lifted above the tallest tower, like a wall behind the skyline, so no tower covers a month.
      const [x, y] = at(w - win.start, -0.6);
      months.push({ x: x + 10, y: y - 8 - tallest * 0.55, label: ws.toLocaleString("default", { month: "short" }) });
      xs.push(x); ys.push(y - 20 - tallest * 0.55);
    }
  }
  const days = DAY_LABELS.map((label, i) => {
    const [x, y] = at(-0.8, i + 0.62);
    xs.push(x - 14);
    return { x: x - 2, y: y + 3, label };
  });
  const minX = Math.min(...xs) - PAD;
  const minY = Math.min(...ys) - PAD;
  const viewBox = `${minX.toFixed(1)} ${minY.toFixed(1)} ${(Math.max(...xs) - minX + PAD).toFixed(1)} ${(Math.max(...ys) - minY + PAD).toFixed(1)}`;

  // Named by the first and last class days.
  const mon = (d) => d.toLocaleString("default", { month: "short" });
  const range = classDays.length ? `${mon(classDays[0].date)} to ${mon(classDays[classDays.length - 1].date)}` : "";

  return { towers, months, days, viewBox, range, stats: { total, busiest, ...computeStreaks(classDays), classDayCount: classDays.length } };
}

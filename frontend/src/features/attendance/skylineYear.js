// The big attendance skyline without any drawing: the days of a year, the three cameras and where every tower
// stands. The website's Attendance page and the Android app's build the same picture from it.
import { computeStreaks } from "./skylineRules";
import { levelForCount } from "./skylinePaint";

export const DAYS = 7;

// ── Isometric projection ────────────────────────────────────────────────────
// Two basis vectors: one step along the week axis (right + slightly down) and
// one along the weekday axis (left + down). Everything else follows from these.
// Each viewpoint is a pair of basis vectors plus a height scale (hs). The camera buttons
// glide between them by interpolating these numbers, so every tower slides smoothly.
export const VIEWS = {
  iso: { label: "Isometric", WEEK: { x: 16.5, y: 6.6 }, DAY: { x: -13.5, y: 7.4 }, hs: 1, wall: 1 },
  // Level ground (WEEK has no vertical part), shallow depth, months along the bottom like a real skyline.
  side: { label: "Skyline", WEEK: { x: 16, y: 0 }, DAY: { x: -3, y: 2.3 }, hs: 2.2, wall: 0 },
  top: { label: "Top", WEEK: { x: 21, y: 0 }, DAY: { x: 0, y: 21 }, hs: 0, wall: 1 },
};
const UNIT_H = 18;    // px of bar height per class attended
const BASE_H = 3.5;   // every tile is a thin slab, so empty days still read as blocks
const TILE = 0.7;     // shrink each tile inside its cell to leave clear gaps
const PAD = 28;

// ── Axes ────────────────────────────────────────────────────────────────────
// Month/weekday labels float above their edge of the slab, with a single
// straight line running under each — and the two lines meet at a shared
// corner (both use the SAME combined offset, so their w=0/d=0 endpoints are
// mathematically identical points, not just visually close).
const AXIS_GAP = 16;      // slab edge → axis anchor (horizontal, in-plane)
const WALL_MARGIN = 16;   // clearance between the tallest tower and the axis line
const WALL_MIN = 2 * UNIT_H; // keeps the axis a consistent height even with sparse data
const LABEL_GAP = 8;      // axis line → label text, upward
export const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];
const MIN_DAY_STEP = 9; // px between two weekdays below which their letters would overlap

const lerp = (a, b, t) => a + (b - a) * t;
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export function lerpView(a, b, t) {
  return {
    label: b.label,
    WEEK: { x: lerp(a.WEEK.x, b.WEEK.x, t), y: lerp(a.WEEK.y, b.WEEK.y, t) },
    DAY: { x: lerp(a.DAY.x, b.DAY.x, t), y: lerp(a.DAY.y, b.DAY.y, t) },
    hs: lerp(a.hs, b.hs, t),
    wall: lerp(a.wall, b.wall, t),
  };
}

// Where everything sits for one camera: the canvas size that just fits the slab, the
// tallest tower and the axis labels, the origin to draw from, and the axis directions.
export function slabLayout(view, weeks, maxTowerH) {
  const { WEEK, DAY, hs } = view;
  const wall = view.wall ?? 1;
  const maxH = maxTowerH * hs;
  const lift = Math.max(maxH, WALL_MIN * hs) + WALL_MARGIN;
  const dayLen = Math.hypot(DAY.x, DAY.y) || 1;
  const weekLen = Math.hypot(WEEK.x, WEEK.y) || 1;
  const outMonth = { x: -DAY.x / dayLen, y: -DAY.y / dayLen };   // away from the d=0 edge
  const outDay = { x: -WEEK.x / weekLen, y: -WEEK.y / weekLen }; // away from the w=0 edge
  const pt = (w, d) => [w * WEEK.x + d * DAY.x, w * WEEK.y + d * DAY.y];
  const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  // On the wall: above the back (d=0) edge, raised clear of the tallest tower.
  const above = (w, d) => {
    const p = pt(w, d);
    return [p[0] + (outMonth.x + outDay.x) * AXIS_GAP, p[1] + (outMonth.y + outDay.y) * AXIS_GAP - lift];
  };
  // On the baseline: just in front of the front (d=DAYS) edge, at ground level.
  const below = (w) => {
    const p = pt(w, DAYS);
    return [p[0] - outMonth.x * AXIS_GAP, p[1] - outMonth.y * AXIS_GAP];
  };
  const axes = {
    showDays: dayLen >= MIN_DAY_STEP, // squeezed days (side view) would pile their letters up
    monthAnchor: (w) => mix(below(w), above(w, 0), wall),
    monthLabel: (w) => {
      const up = above(w, 0);
      const down = below(w);
      return mix([down[0], down[1] + LABEL_GAP + 10], [up[0], up[1] - LABEL_GAP], wall);
    },
    dayAnchor: (d) => above(0, d),
    dayLabel: (d) => { const p = above(0, d); return [p[0], p[1] - LABEL_GAP]; },
  };
  const pts = [];
  for (const w of [0, weeks]) for (const d of [0, DAYS]) { const p = pt(w, d); pts.push(p, [p[0], p[1] - maxH]); }
  for (const w of [0, weeks]) {
    const l = axes.monthLabel(w);
    pts.push(axes.monthAnchor(w), [l[0] - 16, l[1] - 12], [l[0] + 16, l[1] + 3]);
  }
  if (axes.showDays) for (const d of [0, DAYS]) { const l = axes.dayLabel(d); pts.push(axes.dayAnchor(d), [l[0], l[1] - 12]); }
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  return { width: maxX - minX + PAD * 2, height: maxY - minY + PAD * 2, oX: PAD - minX, oY: PAD - minY, lift, axes };
}

export function toLocalKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDate(d) {
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

function shortDate(d) {
  return d ? d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
}

export function rangeLabel(a, b) {
  if (!a || !b) return "—";
  return a.getTime() === b.getTime() ? shortDate(a) : `${shortDate(a)} – ${shortDate(b)}`;
}

// What a day off is called on the chart. Papers are drawn as their own thing because a
// paper day is not an empty day: the student was in, sitting an exam.
export const DAY_OFF_LABEL = { holiday: "Holiday", exam_period: "Papers", no_class: "No classes", substitute_day: "Swapped day" };

// Fold the marked ranges (holidays, paper periods) and that term's exams into one lookup:
// date -> { kind, label, papers: [title] }. A date covered by more than one range takes the
// paper period, matching the server's own rule (utils/reminders.js overrideFor).
export function daysOff(overrides = [], exams = []) {
  // Same order the server uses (utils/reminders.js OVERRIDE_RANK): a swapped day is a
  // single deliberate date saying classes DO happen, so it is never buried by a range.
  const rank = { substitute_day: 3, exam_period: 2, no_class: 1, holiday: 1 };
  const out = {};
  for (const o of overrides) {
    if (!o || !o.startDate || !o.endDate) continue;
    for (const d = new Date(`${o.startDate}T00:00:00Z`); d <= new Date(`${o.endDate}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
      const key = d.toISOString().slice(0, 10);
      const better = !out[key] || (rank[o.kind] || 0) > (rank[out[key].kind] || 0);
      if (better) out[key] = {
        kind: o.kind,
        label: o.label || DAY_OFF_LABEL[o.kind] || "Day off",
        followsWeekday: o.followsWeekday || null,
        papers: out[key] ? out[key].papers : [],
      };
    }
  }
  for (const e of exams) {
    const day = out[e && e.date];
    if (day && day.kind === "exam_period") day.papers.push(e.title || e.subjectName || "Paper");
  }
  return out;
}

export function subjectBeads(byDate, year) {
  const bySubject = new Map();
  const prefix = `${year}-`;
  for (const date of Object.keys(byDate || {}).sort()) {
    if (!date.startsWith(prefix)) continue;
    for (const c of byDate[date].classes || []) {
      const key = c.subjectId != null ? `id:${c.subjectId}` : `name:${c.name || c.code || ""}`;
      if (!bySubject.has(key)) bySubject.set(key, []);
      bySubject.get(key).push({ date, status: c.status });
    }
  }
  return bySubject;
}
export const beadsFor = (map, subject) => map.get(`id:${subject.id}`) || map.get(`name:${subject.name}`) || [];

// How a bead looks for each status: attended is a filled clay bead, late is filled with a warning
// ring, missed is a hollow dashed ring, excused and not-held a hollow dotted ring (neither
// counts towards the percentage, so neither is drawn as a miss).
export function beadKind(status) {
  if (status === "Present") return "attended";
  if (status === "Late") return "late";
  if (status === "Absent") return "missed";
  if (status === "Cancelled") return "notHeld";
  return "excused";
}

// Every day of a year, week by week: { cells, weeks, firstSunday, weekHasClass, weekTotals, ticks (where each month starts), stats }.
// byDate: the attendance rows by date. offDays: what daysOff returned.
export function yearOfDays(byDate, offDays, year, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const jan1 = new Date(year, 0, 1);
  const dec31 = new Date(year, 11, 31);
  const firstSunday = new Date(jan1);
  firstSunday.setDate(jan1.getDate() - jan1.getDay());
  const lastSaturday = new Date(dec31);
  lastSaturday.setDate(dec31.getDate() + (6 - dec31.getDay()));
  const weeks = Math.round((lastSaturday - firstSunday) / (7 * 86400000)) + 1;

  const all = [];
  const classDays = [];
  const ticks = [];
  const weekHasClass = new Array(weeks).fill(false);
  const weekTotals = new Array(weeks).fill(0);
  let total = 0;
  let busiest = { attended: 0, date: null };

  // Pass 1: walk the full 53x7 grid (including out-of-year padding weeks,
  // needed to keep the parallelogram rectangular) to collect stats and find
  // the tallest tower — origin/geometry can't be placed until we know that.
  for (let w = 0; w < weeks; w++) {
    const weekStart = new Date(firstSunday);
    weekStart.setDate(firstSunday.getDate() + w * 7);
    if (weekStart.getDate() <= 7 && weekStart.getFullYear() === year) {
      ticks.push({ w, label: weekStart.toLocaleString("default", { month: "short" }), start: new Date(weekStart) });
    }
    for (let d = 0; d < DAYS; d++) {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + d);
      const inYear = date.getFullYear() === year;
      const isFuture = date > today;
      const key = toLocalKey(date);
      const rec = inYear && !isFuture ? byDate[key] : null;
      const attended = rec ? rec.present + rec.late : 0;
      if (rec) {
        classDays.push({ date, attended });
        total += attended;
        weekHasClass[w] = true;
        weekTotals[w] += attended;
        if (attended > busiest.attended) busiest = { attended, date };
      }
      if (inYear) {
        const off = isFuture ? null : offDays[key] || null;
        all.push({
          w, d, date, key, attended,
          absent: rec ? rec.absent : 0,
          classes: rec && Array.isArray(rec.classes) ? rec.classes : [],
          hasClass: Boolean(rec),
          isFuture,
          level: levelForCount(attended),
          dayOff: off,
          label: formatDate(date),
          papers: off && off.papers.length ? off.papers : null,
          sub: off
            ? off.followsWeekday ? `${off.label} · runs ${off.followsWeekday}'s classes` : off.label
            : rec
              ? `${attended} class${attended === 1 ? "" : "es"} attended${rec.absent ? ` · ${rec.absent} missed` : ""}`
              : isFuture ? "Upcoming" : "No classes scheduled",
        });
      }
    }
  }
  const { longest, current } = computeStreaks(classDays);
  return { cells: all, weeks, firstSunday, weekHasClass, weekTotals, ticks, stats: { total, busiest, longest, current, classDayCount: classDays.length } };
}

// The weeks from win.start to win.end of it, moved up to start at 0, with their month names and the highest tower.
export function weeksInView(all, win) {
  const cells = all.cells.filter((c) => c.w >= win.start && c.w < win.end).map((c) => ({ ...c, w: c.w - win.start }));
  const ticks = all.ticks.filter((t) => t.w >= win.start && t.w < win.end).map((t) => ({ w: t.w - win.start, label: t.label }));
  // A window that opens mid-month still names its first month.
  if (win.start > 0 && (ticks.length === 0 || ticks[0].w >= 3)) {
    const mid = new Date(all.firstSunday);
    mid.setDate(all.firstSunday.getDate() + win.start * 7 + 3);
    ticks.unshift({ w: 0, label: mid.toLocaleString("default", { month: "short" }) });
  }
  const maxTowerH = Math.max(0, ...cells.filter((c) => c.hasClass).map((c) => c.attended * UNIT_H + BASE_H));
  return { cells, ticks, maxTowerH };
}

// The three visible sides of a day's tower for a camera, each a list of four [x, y] corners.
export function towerFaces(cell, { WEEK, DAY, hs: HS }, oX, oY) {
  const h = cell.attended * UNIT_H * HS + BASE_H * Math.min(HS, 1);
  const cx = oX + cell.w * WEEK.x + cell.d * DAY.x;
  const cy = oY + cell.w * WEEK.y + cell.d * DAY.y;
  const ox = ((WEEK.x + DAY.x) * (1 - TILE)) / 2;
  const oy = ((WEEK.y + DAY.y) * (1 - TILE)) / 2;
  const bx = cx + ox, by = cy + oy;
  const wx = WEEK.x * TILE, wy = WEEK.y * TILE;
  const dx = DAY.x * TILE, dy = DAY.y * TILE;

  const p0 = [bx, by];
  const p1 = [bx + wx, by + wy];
  const p2 = [bx + wx + dx, by + wy + dy];
  const p3 = [bx + dx, by + dy];
  const liftFace = ([x, y]) => [x, y - h];
  const t0 = liftFace(p0), t1 = liftFace(p1), t2 = liftFace(p2), t3 = liftFace(p3);
  return { top: [t0, t1, t2, t3], right: [p1, p2, t2, t1], left: [p2, p3, t3, t2] };
}

// Isometric "skyline" view of the year's attendance — the same idea as GitHub's
// old 3D contribution chart. Each day is an extruded tile: HEIGHT is how many
// classes were attended that day, COLOUR is the intensity band.
//
// Drawn as inline SVG rather than CSS 3D transforms because we need ~370
// individually hoverable solids with correct back-to-front overlap; SVG gives us
// exact polygon control and cheap hit-testing, with no extra dependency.
//
// Perf note: hover used to fire getBoundingClientRect() per tower on every
// mouseenter, which forces a synchronous layout — with ~365 adjacent polygons
// that read-then-render cycle firing dozens of times a second is exactly what
// causes hover jank. Fixed by: (1) ONE delegated pointermove handler instead of
// 365 pairs of enter/leave listeners, (2) a ref-based "which cell am I over"
// check that skips setState entirely while the pointer stays over the same
// cell, (3) the tooltip position computed from cached geometry + one
// mount-time container rect instead of a DOM measurement per hover, and
// (4) each tower memoized so only the previously/now-hovered pair re-render.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAccountYears } from '../features/account/useAccountYears';
import { ChevronDown, ChevronLeft, ChevronRight, TriangleAlert, Check, X, Clock, Minus, Box, BarChart3, LayoutGrid, FileText, CalendarDays, ShieldCheck } from "lucide-react";
import { subjectAttendanceAPI, calendarOverrideAPI, examAPI } from "../services/api";
import { PageShell, Panel } from "../components/dashboard/DashKit";
import { PanelLoading } from "../components/common/LoadingSpinner";
import PageMascot from "../components/common/PageMascot";
import DaysOffPanel from "../components/attendance/DaysOffPanel";
import MovedClassesPanel from "../components/attendance/MovedClassesPanel";
import { subjectPalette } from "../components/subjects/subjectPalette";
import Folder from "../components/dashboard/folder/Folder";
import { termWindow, classesToRecover, neighbourDay } from "../features/attendance/skylineRules";

const DAYS = 7;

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
const VIEW_ICONS = { iso: Box, side: BarChart3, top: LayoutGrid };
const UNIT_H = 18;    // px of bar height per class attended
const BASE_H = 3.5;   // every tile is a thin slab, so empty days still read as blocks
const TILE = 0.7;     // shrink each tile inside its cell to leave clear gaps
const PAD = 28;

// Faces are the same colour at different brightness — that shading is what sells
// the 3D. Top catches the most light, the two visible sides progressively less.
const FACE_TOP = 1;
const FACE_RIGHT = 0.92;
const FACE_LEFT = 0.84;

const EMPTY_RGB = [236, 228, 214]; // cream clay
const RISE_PX = 6; // how far a tower lifts off the slab on hover
// Each face is stroked in its OWN colour with round joins → soft, rounded
// clay towers (no outlines at all).
const EDGE_WIDTH = 1.2;

// ── Axes ────────────────────────────────────────────────────────────────────
// Month/weekday labels float above their edge of the slab, with a single
// straight line running under each — and the two lines meet at a shared
// corner (both use the SAME combined offset, so their w=0/d=0 endpoints are
// mathematically identical points, not just visually close).
const AXIS_GAP = 16;      // slab edge → axis anchor (horizontal, in-plane)
const WALL_MARGIN = 16;   // clearance between the tallest tower and the axis line
const WALL_MIN = 2 * UNIT_H; // keeps the axis a consistent height even with sparse data
const LABEL_GAP = 8;      // axis line → label text, upward
const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];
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

// Glides the camera to the chosen viewpoint (instant when the user prefers reduced motion).
function useAnimatedView(key) {
  const [view, setView] = useState(VIEWS[key]);
  const current = useRef(VIEWS[key]);
  useEffect(() => {
    const to = VIEWS[key];
    const from = current.current;
    if (from === to) return undefined;
    const reduce = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { current.current = to; setView(to); return undefined; }
    let raf;
    const t0 = performance.now();
    const DURATION = 750;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / DURATION);
      const next = t >= 1 ? to : lerpView(from, to, easeInOut(t));
      current.current = next;
      setView(next);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key]);
  return view;
}

function levelForCount(n) {
  if (!n) return 0;
  if (n === 1) return 1;
  if (n === 2) return 2;
  if (n === 3) return 3;
  return 4;
}

function toLocalKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// How one class of the day reads in the hover: attended, late (counts as attended), missed or excused.
export function classStatus(status) {
  switch (status) {
    case "Present": return { text: "Attended", Icon: Check, tone: "text-success-ink" };
    case "Late": return { text: "Attended (late)", Icon: Clock, tone: "text-success-ink" };
    case "Absent": return { text: "Missed", Icon: X, tone: "text-focus-ink" };
    case "Excused": return { text: "Excused", Icon: Minus, tone: "text-ink/60" };
    case "Cancelled": return { text: "Not held", Icon: Minus, tone: "text-ink/60" };
    default: return { text: String(status || "Unknown"), Icon: Minus, tone: "text-ink/60" };
  }
}

// Above the tower normally; below its top when there is no room above (near the top of the
// screen); and never past the left or right edge.
export const TIP_HALF_WIDTH = 120;
export const TIP_ROOM_ABOVE = 150;
export function tooltipPlacement(x, y, viewportWidth) {
  const left = Math.min(Math.max(x, TIP_HALF_WIDTH + 8), Math.max(TIP_HALF_WIDTH + 8, viewportWidth - TIP_HALF_WIDTH - 8));
  const below = y < TIP_ROOM_ABOVE;
  return { left, top: y, transform: below ? "translate(-50%, 0) translateY(14px)" : "translate(-50%, -100%) translateY(-8px)" };
}

function formatDate(d) {
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

function shortDate(d) {
  return d ? d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
}

function rangeLabel(a, b) {
  if (!a || !b) return "—";
  return a.getTime() === b.getTime() ? shortDate(a) : `${shortDate(a)} – ${shortDate(b)}`;
}

// Mix the brand colour toward white for the lower intensity bands, so the ramp
// tracks whatever palette the user picked instead of being hard-coded.
function levelRgb(brand, level) {
  if (level === 0) return EMPTY_RGB;
  const t = [0.3, 0.5, 0.75, 1][level - 1];
  return brand.map((c) => Math.round(255 + (c - 255) * t));
}

function faceFill(rgb, k) {
  return `rgb(${rgb.map((c) => Math.round(c * k)).join(",")})`;
}

// Read a colour token off the document so the chart follows the palette picker.
function useTokenRgb(name, fallback) {
  const [rgb, setRgb] = useState(fallback);
  useEffect(() => {
    const read = () => {
      const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      const parts = raw.split(/\s+/).map(Number);
      if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) setRgb(parts);
    };
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-scheme", "class", "style"] });
    return () => obs.disconnect();
  }, [name]);
  return rgb;
}
const useBrandRgb = () => useTokenRgb("--brand", [45, 71, 89]);
// Days off are tinted with the third colour of the palette, so a holiday never reads as
// the plain empty tile of a day that simply had nothing on it.
const useSageRgb = () => useTokenRgb("--sage", [184, 220, 196]);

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

// Streaks are counted over days that actually had classes — weekends and
// holidays shouldn't break a run the student had no way to attend.
function computeStreaks(classDays) {
  let longest = { len: 0, start: null, end: null };
  let run = 0;
  let runStart = null;

  classDays.forEach((d) => {
    if (d.attended > 0) {
      if (run === 0) runStart = d.date;
      run += 1;
      if (run > longest.len) longest = { len: run, start: runStart, end: d.date };
    } else {
      run = 0;
    }
  });

  const current = { len: 0, start: null, end: null };
  for (let i = classDays.length - 1; i >= 0; i--) {
    if (classDays[i].attended <= 0) break;
    current.len += 1;
    current.start = classDays[i].date;
    if (!current.end) current.end = classDays[i].date;
  }
  return { longest, current };
}

// One figure of the stats strip: a small label, the big number with its unit, and a line under it.
function StatCell({ label, value, unit, sub, tone }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-black uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className="mt-1 flex items-baseline gap-1.5">
        <span className={`text-3xl font-black leading-none tabular-nums ${tone}`}>{value}</span>
        <span className="text-sm font-bold text-ink">{unit}</span>
      </p>
      <p className="mt-1 text-xs text-muted truncate">{sub}</p>
    </div>
  );
}

// One tower, memoized. Its geometry/fill props are computed once per
// [byDate, year, brand] change (not per hover), so between hover-triggered
// re-renders they're the same values — React.memo can then bail out for every
// tower except the previously-hovered and newly-hovered pair.
const Tower = React.memo(function Tower({ dataKey, pointsTop, pointsRight, pointsLeft, fillTop, fillRight, fillLeft, isHovered, dashed, selected }) {
  return (
    <g
      data-key={dataKey}
      style={{
        transform: isHovered ? `translateY(-${RISE_PX}px)` : "translateY(0)",
        transition: "transform 140ms ease-out",
      }}
    >
      <polygon points={pointsRight} fill={fillRight} stroke={fillRight} strokeWidth={EDGE_WIDTH} strokeLinejoin="round" />
      <polygon points={pointsLeft} fill={fillLeft} stroke={fillLeft} strokeWidth={EDGE_WIDTH} strokeLinejoin="round" />
      <polygon points={pointsTop} fill={fillTop} stroke={fillTop} strokeWidth={EDGE_WIDTH} strokeLinejoin="round" />
      {/* A marked day off — a holiday, or a day in a paper period — is outlined rather
          than recoloured, so it stays legible in every palette and camera angle. */}
      {selected && (
        <polygon points={pointsTop} fill="none" stroke="rgb(var(--ink))" strokeWidth={1.8} strokeLinejoin="round" />
      )}
      {dashed && (
        <polygon
          points={pointsTop}
          fill="none"
          stroke="rgb(var(--ink) / 0.45)"
          strokeWidth={1.1}
          strokeDasharray="3 2.5"
          strokeLinejoin="round"
        />
      )}
    </g>
  );
});

// One bead per class, oldest first, for each subject in the chosen year. Classes are matched
// to subjects by id; an older server without ids falls back to the subject's name.
const MAX_BEADS = 40; // a long term shows its latest classes and how many earlier ones are hidden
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
// A bead is a picture only: the row it sits in is what you point at or tab to.
function Bead({ kind, palette }) {
  const filled = kind === "attended" || kind === "late";
  return (
    <span
      data-testid="bead"
      data-kind={kind}
      className={`w-3 h-3 rounded-full shrink-0 ${kind === "late" ? "ring-2 ring-warn" : ""} ${kind === "missed" ? "border-2 border-dashed border-focus-ink" : ""} ${kind === "excused" || kind === "notHeld" ? "border-2 border-dotted border-ink/30" : ""}`}
      style={filled ? {
        background: palette.mid,
        boxShadow: `inset 0 2px 2px rgb(var(--surface) / 0.55), inset 0 -2px 2px rgb(var(--ink) / 0.12)`,
      } : undefined}
    />
  );
}

// How many subjects show before the list scrolls inside the card (each row is ROW_H tall).
export const VISIBLE_SUBJECTS = 5;
const ROW_H = 68;
const pctTone = (s) => (s.percentage == null ? "text-muted" : s.isAtRisk ? "text-focus-ink" : s.percentage >= 90 ? "text-success-ink" : "text-ink");

// The card that pops up beside a subject: its percentage, attended and missed, and each missed date.
function SubjectPop({ s, missed, at }) {
  const attended = (s.present || 0) + (s.late || 0);
  return (
    <div
      id="subject-pop"
      role="tooltip"
      className="fixed z-[9999] pointer-events-none max-h-[70vh] overflow-hidden rounded-2xl bg-surface shadow-lg border border-ink/10 px-4 py-3 subject-pop"
      style={at}
    >
      <p className="text-xs font-black text-ink truncate">{s.name}</p>
      <p className="mt-1 flex items-baseline gap-2.5">
        <span className={`text-3xl font-black leading-none tabular-nums ${pctTone(s)}`}>{s.percentage == null ? "—" : `${s.percentage}%`}</span>
        <span className="text-xs font-bold text-muted">{attended} attended · {s.absent || 0} missed</span>
      </p>
      {s.classesTotal > 0 && (
        <p className="mt-1 text-[11px] text-muted">
          {s.classesLeft} of {s.classesTotal} classes left{s.lastClassDate ? ` · last ${formatDate(new Date(`${s.lastClassDate}T00:00:00`))}` : ""}
        </p>
      )}
      {missed.length > 0 ? (
        <>
          <p className="mt-3 mb-1.5 text-[10px] font-black uppercase tracking-[0.08em] text-muted">Missed on</p>
          <div className="flex flex-wrap gap-1.5">
            {missed.map((d) => (
              <span key={d} className="rounded-full bg-[rgb(var(--focus)/0.12)] text-focus-ink px-2 py-0.5 text-[11px] font-bold">
                {new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
              </span>
            ))}
          </div>
        </>
      ) : (
        s.percentage != null && <p className="mt-2 text-xs font-bold text-success-ink">No classes missed.</p>
      )}
    </div>
  );
}

// Below the row, right-aligned to it; above it (growing upwards) when there is no room underneath.
// Kept inside the screen on both sides, so a narrow phone does not cut it off.
export const POP_W = 288;
export function popPlacement(rect, viewH, viewW, popH = 210) {
  const w = Math.min(POP_W, viewW - 16);
  const right = Math.min(Math.max(8, viewW - rect.right), viewW - w - 8);
  return rect.bottom + 6 + popH <= viewH
    ? { top: rect.bottom + 6, right, width: w }
    : { bottom: Math.max(8, viewH - rect.top + 6), right, width: w };
}

// Per-subject attendance: one bead per class (newest on the right) and the percentage. Five subjects
// show; more scroll inside the card, with a scroller that fades in while the pointer is on it.
// Pointing at or tabbing to a subject pops up its numbers and the dates it was missed.
// The page passes in the overview it already loaded (null while it loads); on its own the component fetches it.
export function SubjectBreakdown({ byDate, year, overview }) {
  const [own, setOwn] = useState(null);
  const [pop, setPop] = useState(null); // { id, at }
  // Whether the row's card was already open when the finger or button went down. A tap also fires
  // mouseenter and focus (which open it) before click, so click must not judge by the state it finds.
  const openAtPress = useRef(null);
  // A fixed card would float away from its row when the page scrolls; close it instead.
  useEffect(() => {
    if (!pop) return undefined;
    const close = () => setPop(null);
    window.addEventListener("scroll", close, { capture: true, passive: true });
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, { capture: true });
      window.removeEventListener("resize", close);
    };
  }, [pop]);
  useEffect(() => {
    if (overview !== undefined) return undefined;
    let alive = true;
    subjectAttendanceAPI.getOverview().then((d) => alive && setOwn(d)).catch(() => alive && setOwn({ subjects: [] }));
    return () => { alive = false; };
  }, [overview]);
  const data = overview !== undefined ? overview : own;
  const beadMap = useMemo(() => subjectBeads(byDate, year), [byDate, year]);
  if (!data) return null;
  const rows = (data.subjects || []).slice().sort((a, b) => a.name.localeCompare(b.name));
  const scrolls = rows.length > VISIBLE_SUBJECTS;
  const open = (e, id) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPop({ id, at: popPlacement(r, window.innerHeight, document.documentElement.clientWidth || window.innerWidth) });
  };
  const popped = pop && rows.find((s) => s.id === pop.id);
  return (
    <Panel className="group/scroll min-w-0 hover-scroll-host">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-black text-ink">By subject</h2>
        <span className="text-sm text-muted">
          Overall <b className="text-ink">{data.overallPercentage == null ? "—" : `${data.overallPercentage}%`}</b>
        </span>
      </div>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted mt-1 mb-2" aria-hidden="true">
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-brand" /> attended</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-brand ring-2 ring-warn" /> late</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full border-2 border-dashed border-focus-ink" /> missed</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full border-2 border-dotted border-ink/30" /> excused or not held</span>
        <span>· point at a subject for its missed days</span>
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Add subjects to track attendance per course.</p>
      ) : (
        <div className="relative">
          <ul
            className="hover-scroll divide-y divide-[rgb(var(--ink)/0.07)] overflow-y-auto overscroll-contain -mx-2 px-2"
            style={{ maxHeight: VISIBLE_SUBJECTS * ROW_H }}
            onScroll={() => setPop(null)}
            data-testid="subject-list"
          >
            {rows.map((s) => {
              const palette = subjectPalette(s.color);
              const all = beadsFor(beadMap, s);
              const beads = all.length > MAX_BEADS ? all.slice(all.length - MAX_BEADS) : all;
              const attended = (s.present || 0) + (s.late || 0);
              return (
                <li key={s.id} data-testid="bead-row" style={{ height: ROW_H }} className="flex">
                  <button
                    type="button"
                    aria-label={s.percentage == null ? `${s.name}, no classes yet` : `${s.name}, ${s.percentage}%, ${attended} attended, ${s.absent || 0} missed`}
                    aria-describedby={popped && popped.id === s.id ? "subject-pop" : undefined}
                    onMouseEnter={(e) => open(e, s.id)}
                    onFocus={(e) => open(e, s.id)}
                    onMouseLeave={() => setPop(null)}
                    onBlur={() => setPop(null)}
                    onPointerDown={() => { openAtPress.current = Boolean(popped && popped.id === s.id); }}
                    onClick={(e) => {
                      const wasOpen = openAtPress.current ?? Boolean(popped && popped.id === s.id);
                      openAtPress.current = null;
                      if (wasOpen) setPop(null); else open(e, s.id);
                    }}
                    onKeyDown={(e) => { if (e.key === "Escape") setPop(null); }}
                    className="w-full px-2 rounded-xl grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_4rem] items-center gap-x-4 text-left transition-colors hover:bg-[rgb(var(--brand)/0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-black text-ink truncate">{s.name}</span>
                      {s.code && <span className="block text-[11px] font-bold tracking-wide text-muted truncate">{s.code}</span>}
                    </span>
                    <span className="hidden sm:flex justify-end gap-1.5 overflow-hidden min-w-0" aria-hidden="true">
                      {beads.length === 0
                        ? <span className="text-xs text-muted whitespace-nowrap">No classes marked in {year}</span>
                        : beads.map((b, i) => <Bead key={`${b.date}-${i}`} kind={beadKind(b.status)} palette={palette} />)}
                    </span>
                    <span className={`text-right text-2xl font-black tabular-nums ${pctTone(s)}`}>
                      {s.percentage == null ? <span className="text-xs font-bold">No classes yet</span> : `${s.percentage}%`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {scrolls && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-transparent to-[rgb(var(--surface))] transition-opacity duration-300 group-hover/scroll:opacity-0 group-focus-within/scroll:opacity-0" />
          )}
        </div>
      )}
      {popped && <SubjectPop s={popped} at={pop.at} missed={beadsFor(beadMap, popped).filter((b) => beadKind(b.status) === "missed").map((b) => b.date)} />}
    </Panel>
  );
}

export default function AttendanceSkylinePage() {
  const [byDate, setByDate] = useState({});
  const [offDays, setOffDays] = useState({});
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [yearOpen, setYearOpen] = useState(false);
  const [hover, setHover] = useState(null);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null); // per-subject percentages, for "Needs attention" and "By subject"
  const [scope, setScope] = useState("term"); // "term": the weeks with classes; "year": all of it
  const [selectedKey, setSelectedKey] = useState(null); // the day in the Selected day folder (null: the busiest)
  const yearRef = useRef(null);
  const brand = useBrandRgb();
  const sage = useSageRgb();

  useEffect(() => {
    function onClickOutside(e) {
      if (yearRef.current && !yearRef.current.contains(e.target)) setYearOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    let alive = true;
    subjectAttendanceAPI
      .getAllForUser()
      .then((rows) => {
        if (!alive) return;
        const map = {};
        (rows || []).forEach((r) => { map[r.date] = r; });
        setByDate(map);
        setLoading(false);
      })
      .catch(() => { if (alive) { setByDate({}); setLoading(false); } });

    subjectAttendanceAPI.getOverview().then((d) => alive && setOverview(d)).catch(() => alive && setOverview({ subjects: [], failed: true }));

    // Holidays and paper periods, and the papers themselves. Best effort: the skyline is
    // about attendance, so if either call fails it simply draws without the days off.
    Promise.all([calendarOverrideAPI.getAll(), examAPI.getAll()])
      .then(([overrides, exams]) => { if (alive) setOffDays(daysOff(overrides || [], exams || [])); })
      .catch(() => { if (alive) setOffDays({}); });
    return () => { alive = false; };
  }, []);

  const years = useAccountYears(); // only years since the account was created

  const [viewKey, setViewKey] = useState("iso");
  const view = useAnimatedView(viewKey);
  const WEEK = view.WEEK;
  const DAY = view.DAY;
  const HS = view.hs;

  // Data pass: depends on the attendance, the year and Term / Full year, never on the camera.
  const { raw, days, classDayKeys, stats, monthTicks, weekToTick, totalWeeks, maxTowerH, yearWeeks } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const jan1 = new Date(year, 0, 1);
    const dec31 = new Date(year, 11, 31);
    const firstSunday = new Date(jan1);
    firstSunday.setDate(jan1.getDate() - jan1.getDay());
    const lastSaturday = new Date(dec31);
    lastSaturday.setDate(dec31.getDate() + (6 - dec31.getDay()));
    const weeks = Math.round((lastSaturday - firstSunday) / (7 * 86400000)) + 1;

    const all = [];
    const classDays = [];
    const yearTicks = [];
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
        yearTicks.push({ w, label: weekStart.toLocaleString("default", { month: "short" }), start: new Date(weekStart) });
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

    // Term view keeps only the weeks that have classes (and a week of air either side), moved up to start at 0.
    const win = scope === "term" ? termWindow(weekHasClass) : { start: 0, end: weeks };
    const raw = all.filter((c) => c.w >= win.start && c.w < win.end).map((c) => ({ ...c, w: c.w - win.start }));
    const ticks = yearTicks.filter((t) => t.w >= win.start && t.w < win.end).map((t) => ({ w: t.w - win.start, label: t.label }));
    // A window that opens mid-month still names its first month.
    if (win.start > 0 && (ticks.length === 0 || ticks[0].w >= 3)) {
      const mid = new Date(firstSunday);
      mid.setDate(firstSunday.getDate() + win.start * 7 + 3);
      ticks.unshift({ w: 0, label: mid.toLocaleString("default", { month: "short" }) });
    }
    const weekToTickArr = [];
    for (let w = 0; w < win.end - win.start; w++) {
      let idx = -1;
      ticks.forEach((t, i) => { if (t.w <= w) idx = i; });
      weekToTickArr[w] = idx;
    }
    let maxTowerH = 0;
    raw.forEach((c) => { if (c.hasClass) maxTowerH = Math.max(maxTowerH, c.attended * UNIT_H + BASE_H); });

    const { longest, current } = computeStreaks(classDays);
    return {
      raw,
      days: new Map(all.map((c) => [c.key, c])),
      classDayKeys: all.filter((c) => c.hasClass).map((c) => c.key),
      stats: { total, busiest, longest, current, classDayCount: classDays.length },
      monthTicks: ticks,
      weekToTick: weekToTickArr,
      totalWeeks: win.end - win.start,
      maxTowerH,
      // For the year strip under the chart: each week's classes, the month marks, and the weeks in view.
      yearWeeks: { totals: weekTotals, ticks: yearTicks, start: win.start, end: win.end },
    };
  }, [byDate, year, offDays, scope]);

  // Geometry pass: reruns on every frame of a camera move. Each <Tower> is memoized on its
  // point strings, so only towers whose geometry actually changed repaint.
  const { renderCells, cellByKey, width, height, originX, originY, axes } = useMemo(() => {
    const { width: canvasW, height: canvasH, oX, oY, axes: ax } = slabLayout(view, totalWeeks, maxTowerH);
    const pts = (arr) => arr.map((p) => p.join(",")).join(" ");
    const out = raw.map((cell) => {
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

      // A marked day off is never the plain empty tile: a holiday with nothing on it is
      // tinted, and a paper day the student sat keeps its attended height. Both carry a
      // dashed outline, so "deliberately off" never reads as "nothing happened".
      const off = cell.dayOff;
      const swapped = Boolean(off && off.kind === "substitute_day");
      const rgb = cell.hasClass ? levelRgb(brand, cell.level) : off && !swapped ? sage : EMPTY_RGB;
      const key = `${cell.w}-${cell.d}`;

      return {
        key, w: cell.w, d: cell.d,
        // Screen-space anchor for the tooltip: horizontal center, topmost point
        // of the tower — computed once here instead of measured via the DOM.
        anchorX: (t0[0] + t1[0] + t2[0] + t3[0]) / 4,
        anchorY: Math.min(t0[1], t1[1], t2[1], t3[1]),
        dateKey: cell.key,
        label: cell.label,
        classes: cell.classes,
        dayOff: off,
        papers: cell.papers,
        sub: cell.sub,
        pointsTop: pts([t0, t1, t2, t3]),
        pointsRight: pts([p1, p2, t2, t1]),
        pointsLeft: pts([p2, p3, t3, t2]),
        fillTop: faceFill(rgb, FACE_TOP),
        fillRight: faceFill(rgb, FACE_RIGHT),
        fillLeft: faceFill(rgb, FACE_LEFT),
        dashed: Boolean(off),
      };
    });

    const byKey = new Map(out.map((c) => [c.key, c]));

    return {
      renderCells: out,
      cellByKey: byKey,
      originX: oX,
      originY: oY,
      width: canvasW,
      height: canvasH,
      axes: ax,
    };
  }, [raw, brand, sage, view, totalWeeks, maxTowerH, WEEK.x, WEEK.y, DAY.x, DAY.y, HS]);

  const at = (p) => [originX + p[0], originY + p[1]]; // layout coordinates -> canvas

  // ── Hover: one delegated handler instead of 365 pairs of listeners ────────
  const wrapRef = useRef(null);
  const hoverKeyRef = useRef(null);

  // The tooltip is fixed to the screen, so it would float away from its tower when the page
  // scrolls: hide it instead (the next pointer move shows it again in the right place).
  useEffect(() => {
    function hide() {
      if (hoverKeyRef.current === null) return;
      hoverKeyRef.current = null;
      setHover(null);
    }
    // On touch the tooltip stays after the finger lifts (there is no hover), so a tap outside the chart closes it.
    const tapOutside = (e) => { if (!wrapRef.current || !wrapRef.current.contains(e.target)) hide(); };
    window.addEventListener("scroll", hide, { passive: true });
    window.addEventListener("resize", hide);
    window.addEventListener("pointerdown", tapOutside);
    return () => { window.removeEventListener("scroll", hide); window.removeEventListener("resize", hide); window.removeEventListener("pointerdown", tapOutside); };
  }, []);

  function handlePointerMove(e) {
    const g = e.target.closest && e.target.closest("[data-key]");
    const key = g ? g.getAttribute("data-key") : null;
    if (key === hoverKeyRef.current) return; // same cell as last move — skip the render entirely
    hoverKeyRef.current = key;
    if (!key) { setHover(null); return; }
    const cell = cellByKey.get(key);
    if (!cell) { setHover(null); return; }
    // Measured now, not once at mount: the page may have scrolled, the data may have changed the
    // layout, and a camera change resizes the chart. One measurement per new tower is cheap.
    // On a phone the chart is scaled down to fit, so tower positions are scaled by how much smaller it is drawn.
    const rect = e.currentTarget && e.currentTarget.getBoundingClientRect ? e.currentTarget.getBoundingClientRect() : null;
    const k = rect && width ? rect.width / width : 1;
    setHover({
      x: (rect ? rect.left : 0) + cell.anchorX * k,
      y: (rect ? rect.top : 0) + cell.anchorY * k,
      key,
      w: cell.w,
      d: cell.d,
      label: cell.label,
      sub: cell.sub,
      classes: cell.classes,
      papers: cell.papers,
    });
  }

  function handlePointerLeave(e) {
    if (e && e.pointerType === "touch") return; // a finger lifting is not "leaving": keep the tooltip until the next tap
    hoverKeyRef.current = null;
    setHover(null);
  }

  // Tower keys are positions in the window, so a new window or year makes an old tooltip point at the wrong day.
  useEffect(() => { hoverKeyRef.current = null; setHover(null); }, [scope, year]);

  const activeTickIdx = hover ? weekToTick[hover.w] : -1;
  const activeDay = hover ? hover.d : -1;

  // The Selected day folder: a tapped tower, else the busiest day. The arrows step through class days.
  const defaultKey = stats.busiest.date ? toLocalKey(stats.busiest.date) : classDayKeys[classDayKeys.length - 1] || null;
  const selectedDate = selectedKey && days.has(selectedKey) ? selectedKey : defaultKey;
  const sel = selectedDate ? days.get(selectedDate) : null;
  const prevKey = selectedDate ? neighbourDay(classDayKeys, selectedDate, -1) : null;
  const nextKey = selectedDate ? neighbourDay(classDayKeys, selectedDate, 1) : null;

  function handleClick(e) {
    const g = e.target.closest && e.target.closest("[data-key]");
    const cell = g ? cellByKey.get(g.getAttribute("data-key")) : null;
    if (cell) setSelectedKey(cell.dateKey);
  }

  const threshold = (overview && overview.atRiskBelow) || 75;
  const atRisk = overview && !overview.failed && (overview.subjects || []).length > 0 ? overview.subjects.filter((x) => x.isAtRisk) : null; // null: nothing to say yet
  const weekMax = Math.max(1, ...yearWeeks.totals);
  const weekCount = yearWeeks.totals.length;

  const stat = (props) => <StatCell {...props} />;

  return (
    <PageShell>
      <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-black text-ink tracking-tight">Attendance skyline</h1>
          <p className="text-muted mt-1 text-sm">
            Every class day in {year} — taller means more classes attended.
          </p>
        </div>
        <div className="flex flex-wrap items-start justify-end gap-3 ml-auto max-w-full">
        <div role="radiogroup" aria-label="Viewpoint" className="flex items-center gap-1 rounded-full bg-surface shadow-neu-sm p-1">
          {Object.entries(VIEWS).map(([key, v]) => {
            const Icon = VIEW_ICONS[key];
            const on = key === viewKey;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setViewKey(key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 h-8 text-xs font-bold transition-colors ${on ? "bg-grad-hero text-on-brand shadow-clay-brand" : "text-muted hover:text-ink"}`}
              >
                <Icon size={14} aria-hidden="true" /> {v.label}
              </button>
            );
          })}
        </div>
        <div className="relative" ref={yearRef}>
          <button
            type="button"
            onClick={() => setYearOpen((o) => !o)}
            className="flex items-center gap-1.5 text-xs font-bold bg-grad-hero shadow-clay-brand rounded-full px-3.5 py-1.5 text-on-brand hover:brightness-105 transition"
          >
            {year}
            <ChevronDown size={13} className={`transition-transform duration-200 ${yearOpen ? "rotate-180" : ""}`} />
          </button>
          <div
            className={`absolute right-0 top-full mt-1.5 w-24 bg-surface rounded-xl shadow-lg border border-ink/10 py-1 z-20 origin-top transition-all duration-200 ease-out ${
              yearOpen ? "opacity-100 scale-100 translate-y-0 pointer-events-auto" : "opacity-0 scale-95 -translate-y-1 pointer-events-none"
            }`}
          >
            {years.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => { setYear(y); setSelectedKey(null); setYearOpen(false); }}
                className={`w-full text-left px-3 py-1.5 text-xs font-semibold text-ink hover:bg-ink/5 transition-colors ${y === year ? "bg-ink/5" : ""}`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>
        <PageMascot />
        </div>
      </div>

      {/* The hero: the skyline and its year strip on a soft peach card, the day you picked beside it. */}
      <section
        className="rounded-token-lg shadow-neu p-4 sm:px-5 sm:py-4 grid gap-4 grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_19rem]"
        style={{ background: "linear-gradient(165deg, color-mix(in srgb, rgb(var(--brand)) 13%, rgb(var(--surface))), rgb(var(--surface)) 65%)" }}
      >
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-2">
            <div className="flex items-center gap-2 text-[11px] font-bold text-muted" aria-hidden="true">
              Fewer
              {[0, 1, 2, 3, 4].map((l) => (
                <span key={l} className="w-3.5 h-3.5 rounded-[5px]" style={{ background: `rgb(${levelRgb(brand, l).join(",")})` }} />
              ))}
              More
            </div>
            <div role="radiogroup" aria-label="How much of the year to show" className="flex items-center gap-1 rounded-full bg-surface shadow-neu-sm p-1">
              {[["term", "Term"], ["year", "Full year"]].map(([key, text]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={scope === key}
                  onClick={() => setScope(key)}
                  className={`rounded-full px-3 h-7 text-xs font-bold transition-colors ${scope === key ? "bg-grad-hero text-on-brand shadow-clay-brand" : "text-muted hover:text-ink"}`}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto" ref={wrapRef} onScroll={handlePointerLeave}>
            <svg
              width={width}
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              className="w-full min-w-[560px] md:min-w-0 h-auto mx-auto block"
              style={{ maxWidth: width * 2, maxHeight: 380, cursor: "pointer" }}
              role="img"
              aria-label={`${VIEWS[viewKey].label} view of the attendance chart for ${year}`}
              onPointerMove={handlePointerMove}
              onPointerDown={(e) => { if (e.pointerType === "touch") handlePointerMove(e); }}
              onPointerLeave={handlePointerLeave}
              onClick={handleClick}
            >
              {/* Out-of-year padding cells (the partial weeks before Jan 1 / after
                  Dec 31 needed to keep the grid rectangular) were never added to
                  renderCells, so the slab starts and ends clean with no filler. */}
              {renderCells.map((cell) => (
                <Tower
                  key={cell.key}
                  dataKey={cell.key}
                  pointsTop={cell.pointsTop}
                  pointsRight={cell.pointsRight}
                  pointsLeft={cell.pointsLeft}
                  fillTop={cell.fillTop}
                  fillRight={cell.fillRight}
                  fillLeft={cell.fillLeft}
                  dashed={cell.dashed}
                  selected={cell.dateKey === selectedDate}
                  isHovered={hover ? hover.key === cell.key : false}
                />
              ))}

              {(() => {
                // Two straight lines — one under the months, one under the days —
                // that meet at a shared corner. Both use the SAME combined offset
                // (outMonth*AXIS_GAP + outDay*AXIS_GAP), so their w=0/d=0
                // endpoint is the exact same point, not just visually close.
                const lineStyle = { stroke: "rgb(var(--ink) / 0.22)", strokeWidth: 1 };
                const textStyle = { fill: "rgb(var(--muted))", fontSize: 10, fontWeight: 700, transition: "fill 150ms ease" };
                const textActiveStyle = { fill: "rgb(var(--brand))", fontWeight: 800 };

                const showDayLabels = axes.showDays;
                const monthLineStart = at(axes.monthAnchor(0));
                const monthLineEnd = at(axes.monthAnchor(totalWeeks));
                const dayLineStart = at(axes.dayAnchor(0));
                const dayLineEnd = at(axes.dayAnchor(DAYS));

                return (
                  <g>
                    <line x1={monthLineStart[0]} y1={monthLineStart[1]} x2={monthLineEnd[0]} y2={monthLineEnd[1]} style={lineStyle} />
                    {showDayLabels && <line x1={dayLineStart[0]} y1={dayLineStart[1]} x2={dayLineEnd[0]} y2={dayLineEnd[1]} style={lineStyle} />}

                    {monthTicks.map(({ w, label }, idx) => {
                      const lab = at(axes.monthLabel(w));
                      const active = idx === activeTickIdx;
                      return (
                        <text key={`m-${w}`} x={lab[0]} y={lab[1]} textAnchor="middle" style={active ? { ...textStyle, ...textActiveStyle } : textStyle}>
                          {label}
                        </text>
                      );
                    })}

                    {showDayLabels && DAY_LABELS.map((lbl, d) => {
                      const lab = at(axes.dayLabel(d + 0.5));
                      const active = d === activeDay;
                      return (
                        <text key={`d-${d}`} x={lab[0]} y={lab[1]} textAnchor="middle" style={active ? { ...textStyle, ...textActiveStyle } : textStyle}>
                          {lbl}
                        </text>
                      );
                    })}
                  </g>
                );
              })()}
            </svg>
          </div>

          <p className="md:hidden text-[11px] text-muted text-center mt-1">Swipe sideways to see the whole chart. Tap a tower for its day.</p>

          {/* The whole year at a glance: a bar per week, with the weeks shown above outlined. */}
          <div className="mt-2" data-testid="year-strip">
            <div className="flex items-center justify-between gap-3 flex-wrap mb-1.5">
              <p className="text-[10px] font-black uppercase tracking-[0.08em] text-muted">
                Whole year{scope === "term" ? " · the term in view is outlined" : ""}
              </p>
              {Object.keys(offDays).length > 0 && (
                <p className="text-[11px] text-muted flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[3px] border border-dashed border-ink/45 shrink-0" aria-hidden="true" />
                  Dashed days are marked off. Point at one to see which.
                </p>
              )}
            </div>
            <div className="relative h-8" role="img" aria-label={`Classes attended each week of ${year}`}>
              {yearWeeks.totals.map((n, w) => (
                <span
                  key={w}
                  className="absolute bottom-0 rounded-t-[3px]"
                  style={{
                    left: `${(w / weekCount) * 100}%`,
                    width: `${(0.7 / weekCount) * 100}%`,
                    height: n ? `${Math.max(12, (n / weekMax) * 100)}%` : "2px",
                    background: n ? "rgb(var(--brand))" : "rgb(var(--ink) / 0.14)",
                  }}
                />
              ))}
              <span
                className="absolute inset-y-0 rounded-lg border-2 border-brand bg-[rgb(var(--brand)/0.1)]"
                style={{ left: `${(yearWeeks.start / weekCount) * 100}%`, width: `${((yearWeeks.end - yearWeeks.start) / weekCount) * 100}%` }}
                data-testid="term-outline"
              />
            </div>
            <div className="relative h-4 mt-1" aria-hidden="true">
              {yearWeeks.ticks.map((t, i) => (
                <span key={t.w} className={`absolute text-[10px] font-bold text-muted ${i % 2 ? "hidden sm:block" : ""}`} style={{ left: `${(t.w / weekCount) * 100}%` }}>{t.label}</span>
              ))}
            </div>
          </div>

          {loading && <PanelLoading message="Loading attendance…" />}
          {!loading && stats.classDayCount === 0 && (
            <p className="text-sm text-muted text-center py-4">
              No attendance recorded for {year}. Mark attendance on a subject page to build your skyline.
            </p>
          )}
        </div>

        <div className="grid gap-5 content-start min-w-0 md:grid-cols-2 xl:grid-cols-1">
          <Folder tone="info" icon={<CalendarDays size={13} aria-hidden="true" />} label="Selected day" testId="selected-day">
            {sel ? (
              <>
                <div aria-live="polite">
                <p className="text-lg font-black text-ink leading-tight">{sel.date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</p>
                <p className="text-xs font-bold text-ink/70 mt-0.5">
                  {sel.sub}{selectedDate === defaultKey && stats.busiest.date ? ` · the busiest day of ${year}` : ""}
                </p>
                </div>
                {sel.papers && sel.papers.length > 0 && (
                  <ul className="mt-3 space-y-1" aria-label="Papers that day">
                    {sel.papers.map((title, i) => (
                      <li key={i} className="flex items-center gap-2 text-xs font-bold text-ink"><FileText size={13} aria-hidden="true" /> {title}</li>
                    ))}
                  </ul>
                )}
                {sel.classes.length > 0 && (
                  <ul className="mt-2 divide-y divide-[rgb(var(--ink)/0.08)]" aria-label="Classes that day">
                    {sel.classes.map((c, i) => {
                      const st = classStatus(c.status);
                      return (
                        <li key={i} className="flex items-center gap-2.5 py-1.5">
                          <span className="grid place-items-center w-7 h-7 rounded-full bg-[rgb(var(--ink)/0.07)] shrink-0"><st.Icon size={15} className={st.tone} aria-hidden="true" /></span>
                          <span className="min-w-0">
                            <span className="block text-sm font-black text-ink truncate">{c.name || c.code || "Class"}</span>
                            <span className="block text-xs text-ink/70">{st.text}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            ) : (
              <p className="text-sm text-ink/70">No classes marked in {year} yet. Mark attendance on a subject page and the day shows up here.</p>
            )}
            <div className="mt-2 flex items-center gap-2">
              <button type="button" aria-label="Previous class day" aria-disabled={!prevKey} onClick={() => prevKey && setSelectedKey(prevKey)}
                className="grid place-items-center w-8 h-8 rounded-full bg-surface shadow-neu-sm text-ink aria-disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <button type="button" aria-label="Next class day" aria-disabled={!nextKey} onClick={() => nextKey && setSelectedKey(nextKey)}
                className="grid place-items-center w-8 h-8 rounded-full bg-surface shadow-neu-sm text-ink aria-disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
                <ChevronRight size={16} aria-hidden="true" />
              </button>
              <p className="ml-auto text-[11px] text-ink/70 text-right">Tap any tower to look at its day</p>
            </div>
          </Folder>

          {atRisk && (atRisk.length > 0 ? (
            <Folder tone="coral" icon={<TriangleAlert size={13} aria-hidden="true" />} label="Needs attention" testId="needs-attention">
              <ul className="space-y-2.5">
                {atRisk.slice(0, 3).map((x) => {
                  const n = classesToRecover(x, threshold);
                  return (
                    <li key={x.id} className="flex items-start gap-3">
                      <TriangleAlert size={16} className="mt-0.5 shrink-0 text-brand-ink" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-sm font-black text-ink">{x.name}</span>
                        <span className="block text-xs text-ink/80">
                          {x.percentage}% now, below the {threshold}% you need.
                          {n ? ` Attend the next ${n} in a row to get back to ${threshold}%.` : ""}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              {atRisk.length > 3 && <p className="mt-2 text-xs font-bold text-ink/80">+{atRisk.length - 3} more below {threshold}%, see By subject.</p>}
            </Folder>
          ) : (
            <Folder tone="sage" icon={<ShieldCheck size={13} aria-hidden="true" />} label="Needs attention" testId="needs-attention">
              <p className="text-sm font-black text-ink">Every subject is at {threshold}% or more.</p>
              <p className="text-xs text-ink/80 mt-0.5">Nothing to catch up on right now.</p>
            </Folder>
          ))}
        </div>
      </section>

      <section className="mt-4 rounded-token-lg bg-surface shadow-neu px-5 py-4 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4" aria-label="Attendance in numbers">
        <div>{stat({ label: `Total ${year}`, value: stats.total.toLocaleString(), unit: "classes", sub: `across ${stats.classDayCount} class day${stats.classDayCount === 1 ? "" : "s"}`, tone: "text-brand-ink" })}</div>
        <div className="lg:border-l lg:border-[rgb(var(--ink)/0.08)] lg:pl-6">{stat({ label: "Longest streak", value: stats.longest.len, unit: "days", sub: rangeLabel(stats.longest.start, stats.longest.end), tone: "text-success-ink" })}</div>
        <div className="lg:border-l lg:border-[rgb(var(--ink)/0.08)] lg:pl-6">{stat({ label: "Current streak", value: stats.current.len, unit: "days", sub: rangeLabel(stats.current.start, stats.current.end), tone: "text-info-ink" })}</div>
        <div className="lg:border-l lg:border-[rgb(var(--ink)/0.08)] lg:pl-6">{stat({ label: "Busiest day", value: stats.busiest.attended, unit: "classes", sub: stats.busiest.date ? formatDate(stats.busiest.date) : "—", tone: "text-warn-ink" })}</div>
      </section>

      {/* By subject on the left; days off and moved classes stacked on its right. */}
      <div className="mt-5 grid gap-5 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_22rem] items-start">
        <SubjectBreakdown byDate={byDate} year={year} overview={overview} />
        <div className="grid gap-4 grid-cols-[minmax(0,1fr)] min-w-0">
          <DaysOffPanel />
          <MovedClassesPanel />
        </div>
      </div>

      {hover && (
        <div
          className="fixed z-[9999] pointer-events-none bg-surface text-ink rounded-md shadow-lg border border-ink/10 px-2.5 py-1.5 whitespace-nowrap"
          style={tooltipPlacement(hover.x, hover.y, window.innerWidth)}
        >
          <p className="text-xs font-bold">{hover.label}</p>
          <p className="text-[11px] text-ink/70">{hover.sub}</p>
          {hover.papers && hover.papers.length > 0 && (
            <ul className="mt-1.5 space-y-1 border-t border-ink/10 pt-1.5" aria-label="Papers that day">
              {hover.papers.map((title, i) => (
                <li key={i} className="flex items-center gap-2 text-[11px]">
                  <FileText size={12} className="text-ink/60" aria-hidden="true" />
                  <span className="font-semibold text-ink truncate max-w-[9rem] sm:max-w-none">{title}</span>
                </li>
              ))}
            </ul>
          )}
          {hover.classes && hover.classes.length > 0 && (
            <ul className="mt-1.5 space-y-1 border-t border-ink/10 pt-1.5" aria-label="Classes that day">
              {hover.classes.map((c, i) => {
                const st = classStatus(c.status);
                return (
                  <li key={i} className="flex items-center gap-2 text-[11px]">
                    <st.Icon size={12} className={st.tone} aria-hidden="true" />
                    <span className="font-semibold text-ink truncate max-w-[9rem] sm:max-w-none">{c.name || c.code || "Class"}</span>
                    <span className={`ml-auto pl-3 ${st.tone}`}>{st.text}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </PageShell>
  );
}

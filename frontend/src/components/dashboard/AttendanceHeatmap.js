// The dashboard's attendance card: the term's class days as a small 3D skyline (the same
// towers as the Attendance page), with the year's numbers beside it. It keeps the size of the
// heatmap it replaced: the chart area is exactly as tall as the old grid was.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAccountYears } from "../../features/account/useAccountYears";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ChevronDown } from "lucide-react";
import { subjectAttendanceAPI } from "../../services/api";
import { termWindow, computeStreaks } from "../../features/attendance/skylineRules";
import { EMPTY_RGB, FACE_TOP, FACE_RIGHT, FACE_LEFT, levelForCount, levelRgb, faceFill, useTokenRgb } from "../../features/attendance/skylinePaint";

const DAYS = 7;
const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];
// The old heatmap's grid: a month row (16 + 4) and seven 16px rows with 4px gaps, plus 4px under it.
export const CHART_H = 20 + 7 * 16 + 6 * 4 + 4;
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
function formatDate(d) {
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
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

function Stat({ label, value, unit, tone }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-black uppercase tracking-[0.08em] text-muted truncate">{label}</p>
      <p className="mt-0.5 flex items-baseline gap-1.5">
        <span className={`text-[28px] font-black leading-none tabular-nums ${tone}`}>{value}</span>
        <span className="text-xs font-bold text-ink">{unit}</span>
      </p>
    </div>
  );
}

export default function AttendanceHeatmap() {
  const [byDate, setByDate] = useState({});
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [hover, setHover] = useState(null);
  const [yearOpen, setYearOpen] = useState(false);
  const yearRef = useRef(null);
  const navigate = useNavigate();
  const brand = useTokenRgb("--brand", [45, 71, 89]);

  useEffect(() => {
    function onClickOutside(e) {
      if (yearRef.current && !yearRef.current.contains(e.target)) setYearOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    let alive = true;
    subjectAttendanceAPI.getAllForUser()
      .then((rows) => {
        if (!alive) return;
        const map = {};
        (rows || []).forEach((r) => { map[r.date] = r; });
        setByDate(map);
      })
      .catch(() => { if (alive) setByDate({}); });
    return () => { alive = false; };
  }, []);

  // A tooltip fixed to the screen would drift away from its tower when the page scrolls.
  useEffect(() => {
    if (!hover) return undefined;
    const hide = () => setHover(null);
    window.addEventListener("scroll", hide, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", hide, { capture: true });
  }, [hover]);

  const years = useAccountYears(); // only years since the account was created
  const sky = useMemo(() => buildSkyline(byDate, year), [byDate, year]);
  const byKey = useMemo(() => new Map(sky.towers.map((t) => [t.key, t])), [sky]);
  const { stats } = sky;
  const hasAny = stats.classDayCount > 0;

  function onMove(e) {
    const g = e.target.closest && e.target.closest("[data-key]");
    const t = g ? byKey.get(g.getAttribute("data-key")) : null;
    if (!t) { setHover(null); return; }
    if (hover && hover.key === t.key) return;
    const r = g.getBoundingClientRect();
    setHover({
      key: t.key,
      x: r.left + r.width / 2,
      y: r.top,
      label: formatDate(t.date),
      sub: t.hasClass ? `${t.attended} class${t.attended === 1 ? "" : "es"} attended` : "No classes",
    });
  }

  const open = () => navigate("/attendance");

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-2">
        <p className="text-xs text-muted font-medium min-w-0 truncate">
          {hasAny ? "This term in 3D. Point at a tower for its day; click to open the full skyline." : "Mark attendance on a subject page to see it here"}
        </p>
        <div className="relative shrink-0" ref={yearRef}>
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
                onClick={() => { setYear(y); setYearOpen(false); setHover(null); }}
                className={`w-full text-left px-3 py-1.5 text-xs font-semibold text-ink hover:bg-ink/5 transition-colors ${y === year ? "bg-ink/5" : ""}`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* The one row is pinned to CHART_H (an auto row would grow to the chart's natural height on a wide
          card and push it over the legend); the chart then scales down to fit inside it. */}
      <div
        data-testid="skyline-area"
        className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_17rem] lg:grid-cols-[minmax(0,1fr)_20rem] overflow-hidden"
        style={{ height: CHART_H, gridTemplateRows: `${CHART_H}px` }}
      >
        {/* The chart doubles as the link to the full skyline. */}
        <div
          role="link"
          tabIndex={0}
          aria-label="Open the 3D attendance skyline"
          onClick={open}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}
          className="relative min-w-0 min-h-0 h-full overflow-hidden cursor-pointer rounded-token-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <svg
            viewBox={sky.viewBox}
            preserveAspectRatio="xMidYMid meet"
            className="absolute inset-0 w-full h-full block"
            role="img"
            aria-label={`Attendance skyline for ${year}: ${stats.total} classes attended on ${stats.classDayCount} class days`}
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          >
            {sky.towers.map((t) => {
              const rgb = t.hasClass ? levelRgb(brand, t.level) : EMPTY_RGB;
              const on = hover && hover.key === t.key;
              return (
                <g key={t.key} data-key={t.key}>
                  {[[t.right, FACE_RIGHT], [t.left, FACE_LEFT], [t.top, FACE_TOP]].map(([pts, k], i) => (
                    <polygon key={i} points={pts} fill={faceFill(rgb, k)} stroke={on ? "rgb(var(--ink))" : faceFill(rgb, k)} strokeWidth={on ? 1.4 : 1} strokeLinejoin="round" />
                  ))}
                </g>
              );
            })}
            {sky.months.map((mo) => (
              <text key={mo.label + mo.x} x={mo.x} y={mo.y} style={{ fill: "rgb(var(--muted))", fontSize: 10, fontWeight: 800 }}>{mo.label}</text>
            ))}
            {sky.days.map((d, i) => (
              <text key={i} x={d.x} y={d.y} textAnchor="end" style={{ fill: "rgb(var(--muted))", fontSize: 9, fontWeight: 800 }}>{d.label}</text>
            ))}
          </svg>
        </div>

        <div className="hidden md:grid grid-cols-2 gap-x-5 gap-y-2.5 content-center min-h-0 overflow-hidden pl-5 border-l border-[rgb(var(--ink)/0.08)] min-w-0">
          <Stat label={`Total ${year}`} value={stats.total} unit="classes" tone="text-brand-ink" />
          <Stat label="Busiest day" value={stats.busiest.attended} unit="classes" tone="text-warn-ink" />
          <Stat label="Longest streak" value={stats.longest.len} unit="days" tone="text-success-ink" />
          <Stat label="Current streak" value={stats.current.len} unit="days" tone="text-info-ink" />
          <button type="button" onClick={open} className="col-span-2 justify-self-start inline-flex items-center gap-1.5 text-xs font-black text-brand-ink hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
            Open the full skyline <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      {hover && (
        <div
          className="fixed z-[9999] pointer-events-none bg-surface text-ink rounded-md shadow-lg border border-ink/10 px-2.5 py-1.5 whitespace-nowrap"
          style={{ left: hover.x, top: hover.y, transform: "translate(-50%, -100%) translateY(-8px)" }}
        >
          <p className="text-xs font-bold">{hover.label}</p>
          <p className="text-[11px] text-ink/70">{hover.sub}</p>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 mt-3">
        <span className="text-[10px] text-muted font-bold">{hasAny ? sky.range : ""}</span>
        <div className="flex items-center gap-1" aria-hidden="true">
          <span className="text-[10px] text-muted font-bold">Less</span>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <span key={lvl} className="w-4 h-4 rounded-sm" style={{ background: `rgb(${levelRgb(brand, lvl).join(",")})` }} />
          ))}
          <span className="text-[10px] text-muted font-bold">More</span>
        </div>
      </div>
    </div>
  );
}

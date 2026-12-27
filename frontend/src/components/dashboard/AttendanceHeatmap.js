// The dashboard's attendance card: the term's class days as a small 3D skyline (the same
// towers as the Attendance page), with the year's numbers beside it. It keeps the size of the
// heatmap it replaced: the chart area is exactly as tall as the old grid was.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAccountYears } from "../../features/account/useAccountYears";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ChevronDown } from "lucide-react";
import { subjectAttendanceAPI } from "../../services/api";
import { buildSkyline } from "../../features/attendance/skylineShapes";
import { EMPTY_RGB, FACE_TOP, FACE_RIGHT, FACE_LEFT, levelRgb, faceFill, useTokenRgb } from "../../features/attendance/skylinePaint";

// The old heatmap's grid: a month row (16 + 4) and seven 16px rows with 4px gaps, plus 4px under it.
export const CHART_H = 20 + 7 * 16 + 6 * 4 + 4;
function formatDate(d) {
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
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

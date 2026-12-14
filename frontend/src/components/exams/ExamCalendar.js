import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthWeeks, ymd } from "../../features/exams/examsLogic";
import { fmt12 } from "../../features/schedule/todayClasses";
import { typeRgb, TypeTag, dateLabel } from "./ExamItem";

// The date-sheet view: a month as a calendar (Monday first), each exam or deadline on its day in its type's
// colour; today is outlined. Pointing at (or tabbing to) one pops up its details; clicking it opens it for editing.

function placeBeside(rect, viewW, viewH, w = 260, h = 170) {
  const width = Math.min(w, viewW - 16);
  const left = Math.min(Math.max(8, rect.left), viewW - width - 8);
  return rect.bottom + 6 + h <= viewH ? { left, top: rect.bottom + 6, width } : { left, bottom: viewH - rect.top + 6, width };
}

export default function ExamCalendar({ exams, onEdit, today: fixedToday }) {
  const today = fixedToday || new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [pop, setPop] = useState(null); // { x, at }
  const weeks = useMemo(() => monthWeeks(month.getFullYear(), month.getMonth()), [month]);
  const byDay = useMemo(() => {
    const m = {};
    (exams || []).forEach((x) => { if (x.date) (m[x.date] = m[x.date] || []).push(x); });
    Object.values(m).forEach((list) => list.sort((a, b) => (a.time || "").localeCompare(b.time || "")));
    return m;
  }, [exams]);
  const todayKey = ymd(today);
  const shift = (k) => { setPop(null); setMonth((d) => new Date(d.getFullYear(), d.getMonth() + k, 1)); };

  useEffect(() => {
    if (!pop) return undefined;
    const close = () => setPop(null);
    window.addEventListener("scroll", close, { capture: true, passive: true });
    window.addEventListener("resize", close);
    return () => { window.removeEventListener("scroll", close, { capture: true }); window.removeEventListener("resize", close); };
  }, [pop]);

  const show = (e, x) => setPop({ x, at: placeBeside(e.currentTarget.getBoundingClientRect(), document.documentElement.clientWidth || window.innerWidth, window.innerHeight) });
  const title = month.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <section data-testid="exam-calendar" className="rounded-token-lg bg-surface shadow-neu p-4 sm:p-5" aria-label={`Date sheet, ${title}`}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-lg font-black text-ink">{title}</h2>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => { setPop(null); setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); }} className="h-8 px-3 rounded-full text-xs font-black bg-[rgb(var(--ink)/0.06)] text-ink hover:bg-[rgb(var(--ink)/0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">Today</button>
          <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="w-8 h-8 grid place-items-center rounded-full bg-[rgb(var(--ink)/0.06)] text-ink hover:bg-[rgb(var(--ink)/0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"><ChevronLeft size={16} /></button>
          <button type="button" aria-label="Next month" onClick={() => shift(1)} className="w-8 h-8 grid place-items-center rounded-full bg-[rgb(var(--ink)/0.06)] text-ink hover:bg-[rgb(var(--ink)/0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"><ChevronRight size={16} /></button>
        </div>
      </div>
      {/* Seven columns need room: a phone scrolls the calendar sideways instead of squashing it. */}
      <div className="overflow-x-auto -mx-1 px-1 pb-1">
        <div className="min-w-[40rem]">
          <div className="grid grid-cols-7 gap-2 mb-1.5" aria-hidden="true">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <p key={d} className="text-center text-[10px] font-black uppercase tracking-[0.08em] text-muted">{d}</p>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {weeks.flat().map((d) => {
              const key = ymd(d);
              const items = byDay[key] || [];
              const inMonth = d.getMonth() === month.getMonth();
              const isToday = key === todayKey;
              return (
                <div
                  key={key}
                  data-testid={`day-${key}`}
                  className={`min-h-[6.5rem] rounded-2xl p-2 flex flex-col gap-1 ${inMonth ? "bg-[rgb(var(--ink)/0.025)]" : "opacity-45"} ${isToday ? "ring-2 ring-brand" : ""}`}
                >
                  <p className={`flex items-center justify-between text-[11px] font-black ${isToday ? "text-brand-ink" : "text-muted"}`}>
                    <span>{d.getDate() === 1 ? d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : d.getDate()}</span>
                    {isToday && <span className="rounded-full bg-brand text-on-brand px-1.5 text-[9px]">TODAY</span>}
                  </p>
                  {items.map((x) => {
                    const c = typeRgb(x.type).join(",");
                    return (
                      <button
                        key={x.id}
                        type="button"
                        onClick={() => { setPop(null); onEdit(x); }}
                        onMouseEnter={(e) => show(e, x)}
                        onFocus={(e) => show(e, x)}
                        onMouseLeave={() => setPop(null)}
                        onBlur={() => setPop(null)}
                        onKeyDown={(e) => { if (e.key === "Escape") setPop(null); }}
                        aria-describedby={pop && pop.x.id === x.id ? "exam-pop" : undefined}
                        aria-label={`${x.subjectName ? `${x.subjectName} ` : ""}${x.title}, ${x.type || "item"}, ${dateLabel(x.date)}${x.time ? `, ${fmt12(x.time)}` : ""}${x.isDone ? ", done" : ""}. Edit`}
                        className={`w-full text-left rounded-lg px-1.5 py-1 border-l-[3px] transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${x.isDone ? "opacity-55" : ""}`}
                        style={{ background: `rgba(${c},0.2)`, borderColor: `rgb(${c})` }}
                      >
                        <span className={`block text-[11px] font-black text-ink truncate ${x.isDone ? "line-through" : ""}`}>{x.title}</span>
                        <span className="block text-[9px] font-bold text-muted truncate">{[x.time ? fmt12(x.time) : null, x.location].filter(Boolean).join(" · ") || x.subjectName || x.type}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {pop && (
        <div id="exam-pop" role="tooltip" className="subject-pop fixed z-[9999] pointer-events-none rounded-2xl bg-surface shadow-lg border border-ink/10 px-3.5 py-3" style={pop.at}>
          <p className="flex items-center gap-2"><span className="text-sm font-black text-ink">{pop.x.title}</span><TypeTag type={pop.x.type} /></p>
          <p className="mt-1 text-xs font-bold text-ink">{pop.x.subjectName || "General"}</p>
          <p className="mt-0.5 text-xs text-muted">{[dateLabel(pop.x.date), pop.x.time ? fmt12(pop.x.time) : null, pop.x.location, pop.x.duration ? `${pop.x.duration} min` : null].filter(Boolean).join(" · ")}</p>
          {pop.x.notes && <p className="mt-1 text-xs text-muted line-clamp-3">{pop.x.notes}</p>}
          <p className="mt-1.5 text-[10px] font-bold text-muted">{pop.x.isDone ? "Done. " : ""}Click to edit.</p>
        </div>
      )}
    </section>
  );
}

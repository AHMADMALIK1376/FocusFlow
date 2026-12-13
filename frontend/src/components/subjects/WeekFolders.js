import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, Clock } from "lucide-react";
import Folder from "../dashboard/folder/Folder";
import { fmtRange } from "../../features/schedule/todayClasses";
import { isLabSubject } from "../../features/subjects/subjectStats";
import { weekPlan, gapLabel } from "../../features/subjects/weekPlan";
import { subjectPalette } from "./subjectPalette";
import { DAY_SHORT, subjectSymbol } from "./subjectInfo";
import SubjectPop, { popBeside } from "./SubjectPop";

// The Subjects page's timetable: a folder for each day, its classes stacked in time order with the free
// time between them. Today's folder has a coral back; the class on now is ringed. Pointing at (or tabbing
// to) a class pops up its details; clicking it opens the subject.

const PLAIN_FRONT = { front: "rgb(var(--surface))" };

export default function WeekFolders({ subjects, attendance = {}, onOpen, now }) {
  const [clock, setClock] = useState(() => now || new Date());
  // Move "today" and "now" along while the page stays open (a minute is plenty).
  useEffect(() => {
    if (now) return undefined;
    const t = setInterval(() => setClock(new Date()), 60000);
    return () => clearInterval(t);
  }, [now]);
  const days = useMemo(() => weekPlan(subjects, now || clock), [subjects, now, clock]);
  const [pop, setPop] = useState(null); // { key, subject, el, at }
  const place = (el) => popBeside(el.getBoundingClientRect(), document.documentElement.clientWidth || window.innerWidth, window.innerHeight);

  // A scroll (also the one that brings a tabbed-to class into view) moves the card with its class; once
  // the class has left the screen the card closes. A resize just moves it.
  const key = pop && pop.key;
  useEffect(() => {
    if (!key) return undefined;
    const follow = () => setPop((p) => {
      if (!p || !p.el.isConnected) return null;
      const r = p.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return null;
      return { ...p, at: place(p.el) };
    });
    window.addEventListener("scroll", follow, { capture: true, passive: true });
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow, { capture: true });
      window.removeEventListener("resize", follow);
    };
  }, [key]);

  const show = (e, k, subject) => {
    const el = e.currentTarget;
    setPop({ key: k, subject, el, at: place(el) });
  };

  return (
    <div
      data-testid="week-folders"
      className="grid gap-4 items-start grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
      style={{ "--days": days.length }}
    >
      <style>{`@media (min-width: 1280px) { [data-testid="week-folders"] { grid-template-columns: repeat(var(--days), minmax(0, 1fr)); } }`}</style>
      {days.map(({ day, isToday, items, count }) => (
        <Folder
          key={day}
          tone={isToday ? "coral" : "neutral"}
          colors={PLAIN_FRONT}
          icon={<CalendarDays size={13} aria-hidden="true" />}
          label={`${(DAY_SHORT[day] || day).toUpperCase()} · ${count} CLASS${count === 1 ? "" : "ES"}`}
          testId={`day-${day}`}
          className="min-w-0"
        >
          {count === 0 ? (
            <p className="text-sm text-muted py-2">No classes</p>
          ) : (
            <ul className="grid gap-2" aria-label={`${day} classes${isToday ? ", today" : ""}`}>
              {items.map((it, i) => {
                if (it.kind === "gap") {
                  return (
                    <li key={`gap-${i}`} className="flex items-center gap-2 text-[10px] font-bold text-muted" aria-label={`free ${gapLabel(it.minutes)}`}>
                      <span className="flex-1 border-t border-dashed border-ink/15" />free {gapLabel(it.minutes)}<span className="flex-1 border-t border-dashed border-ink/15" />
                    </li>
                  );
                }
                const s = it.subject;
                const pal = subjectPalette(s.color);
                const lab = isLabSubject(s);
                const key = `${day}-${i}`;
                const time = fmtRange(it.slot.start, it.slot.end);
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => onOpen(s)}
                      onMouseEnter={(e) => show(e, key, s)}
                      onFocus={(e) => show(e, key, s)}
                      onMouseLeave={() => setPop(null)}
                      onBlur={() => setPop(null)}
                      onKeyDown={(e) => { if (e.key === "Escape") setPop(null); }}
                      aria-describedby={pop && pop.key === key ? "subject-pop" : undefined}
                      aria-label={`${subjectSymbol(s)} ${s.name}, ${time}${it.slot.room ? `, ${it.slot.room}` : ""}${it.isNow ? ", on now" : ""}`}
                      className={`w-full text-left rounded-2xl px-3 py-2.5 border-2 transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${lab ? "border-dashed" : "border-transparent"} ${it.isNow ? "ring-2 ring-brand ring-offset-2 ring-offset-[rgb(var(--surface))]" : ""}`}
                      style={{ background: pal.cardBg, borderColor: lab ? pal.mid : undefined }}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-[15px] font-black tracking-tight truncate" style={{ color: pal.deep }}>{subjectSymbol(s)}</span>
                        {it.isNow ? (
                          <span className="shrink-0 rounded-full bg-brand text-on-brand px-2 py-0.5 text-[9px] font-black tracking-wider">NOW</span>
                        ) : (
                          <span className="shrink-0 rounded-full bg-surface/70 px-2 py-0.5 text-[9px] font-black tracking-wider" style={{ color: pal.deep }}>{lab ? "LAB" : "THEORY"}</span>
                        )}
                      </span>
                      <span className="block mt-0.5 text-xs font-bold leading-snug line-clamp-2" style={{ color: pal.ink }}>{s.name}</span>
                      <span className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-muted">
                        <Clock size={11} aria-hidden="true" /> {time}{it.slot.room ? ` · ${it.slot.room}` : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Folder>
      ))}
      {pop && <SubjectPop subject={pop.subject} attendance={attendance[pop.subject.id]} at={pop.at} />}
    </div>
  );
}

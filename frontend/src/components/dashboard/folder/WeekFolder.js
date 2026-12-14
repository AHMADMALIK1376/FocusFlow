import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import Folder from "./Folder";
import { useSubjects } from "../../../features/subjects/useSubjects";
import { weekPlan } from "../../../features/subjects/weekPlan";
import { subjectPalette } from "../../subjects/subjectPalette";
import { subjectSymbol, DAY_SHORT } from "../../subjects/subjectInfo";
import { fmtRange } from "../../../features/schedule/todayClasses";
import SubjectPop, { popBeside } from "../../subjects/SubjectPop";

// "Your week" on the dashboard: a tube per weekday with a bead per class in its subject's colour, today ringed.
// Pointing at (or tabbing to) a bead pops up that subject's times, room, teacher and attendance; clicking it
// opens the subject. A folder with a plain front, like the rest of the rail.

// Attendance per subject from the overview the dashboard already has.
export function attendanceById(summary) {
  const out = {};
  for (const s of (summary && summary.subjects) || []) {
    const attended = (s.present || 0) + (s.late || 0);
    out[s.id] = { attended, total: attended + (s.absent || 0), pct: s.percentage == null ? null : s.percentage };
  }
  return out;
}

// "13 classes · Mon is busiest" (ties go to the earlier day; nothing on: "No classes this week").
export function weekLine(days) {
  const total = days.reduce((n, d) => n + d.count, 0);
  if (!total) return "No classes this week";
  const busiest = days.reduce((a, b) => (b.count > a.count ? b : a));
  return `${total} class${total === 1 ? "" : "es"} · ${DAY_SHORT[busiest.day] || busiest.day} is busiest`;
}

export default function WeekFolder({ attendanceSummary, now }) {
  const { subjects } = useSubjects();
  const navigate = useNavigate();
  const days = useMemo(() => weekPlan(subjects, now || new Date()), [subjects, now]);
  const attendance = useMemo(() => attendanceById(attendanceSummary), [attendanceSummary]);
  const [pop, setPop] = useState(null); // { key, subject, at }
  const credits = subjects.reduce((n, s) => n + (Number(s.creditHours) || 0), 0);

  useEffect(() => {
    if (!pop) return undefined;
    const close = () => setPop(null);
    window.addEventListener("scroll", close, { capture: true, passive: true });
    window.addEventListener("resize", close);
    return () => { window.removeEventListener("scroll", close, { capture: true }); window.removeEventListener("resize", close); };
  }, [pop]);

  const show = (e, key, subject) => setPop({ key, subject, at: popBeside(e.currentTarget.getBoundingClientRect(), document.documentElement.clientWidth || window.innerWidth, window.innerHeight) });

  return (
    <Folder
      tone="neutral"
      colors={{ front: "rgb(var(--surface))" }}
      icon={<CalendarDays size={13} aria-hidden="true" />}
      label="YOUR WEEK"
      badge={subjects.length ? <span className="ml-auto text-[10px] font-black text-muted whitespace-nowrap">{subjects.length} subject{subjects.length === 1 ? "" : "s"} · {credits} cr</span> : undefined}
      testId="week-folder"
      className="min-w-0"
    >
      {subjects.length === 0 ? (
        <p className="text-sm text-muted py-2">Add your subjects to see your week here.</p>
      ) : (
        <>
          <div className="flex justify-between gap-2" role="list" aria-label="Classes this week">
            {days.map(({ day, isToday, items, count }) => (
              <div key={day} role="listitem" className="flex flex-col items-center gap-1.5 min-w-0 flex-1" aria-label={`${day}, ${count} class${count === 1 ? "" : "es"}${isToday ? ", today" : ""}`}>
                <div
                  data-testid={`tube-${day}`}
                  className={`w-full max-w-[3rem] min-h-[6rem] rounded-full flex flex-col items-center justify-center gap-1 py-3 ${isToday ? "bg-[rgb(var(--brand)/0.08)] ring-2 ring-brand" : "bg-[rgb(var(--ink)/0.05)]"}`}
                >
                  {items.filter((x) => x.kind === "class").map((c, i) => {
                    const pal = subjectPalette(c.subject.color);
                    const key = `${day}-${i}`;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => navigate(`/subjects/${c.subject.id}`)}
                        onMouseEnter={(e) => show(e, key, c.subject)}
                        onFocus={(e) => show(e, key, c.subject)}
                        onMouseLeave={() => setPop(null)}
                        onBlur={() => setPop(null)}
                        onKeyDown={(e) => { if (e.key === "Escape") setPop(null); }}
                        aria-describedby={pop && pop.key === key ? "subject-pop" : undefined}
                        aria-label={`${subjectSymbol(c.subject)} ${c.subject.name}, ${day} ${fmtRange(c.slot.start, c.slot.end)}${c.slot.room ? `, ${c.slot.room}` : ""}`}
                        className={`w-[70%] h-3 rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${c.isNow ? "ring-2 ring-brand" : ""}`}
                        style={{ background: pal.mid }}
                      />
                    );
                  })}
                </div>
                <span className={`text-[11px] font-black ${isToday ? "text-brand-ink" : "text-muted"}`}>{(DAY_SHORT[day] || day).charAt(0)}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs font-bold text-muted">{weekLine(days)}</p>
        </>
      )}
      {pop && <SubjectPop subject={pop.subject} attendance={attendance[pop.subject.id]} at={pop.at} />}
    </Folder>
  );
}

import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import Folder from "../dashboard/folder/Folder";
import { nextUp, countdownParts, groupExams } from "../../features/exams/examsLogic";
import { fmt12 } from "../../features/schedule/todayClasses";
import { dateLabel } from "./ExamItem";

// "Coming up": a live countdown (days, hours, minutes) to the next exam, quiz or test (or, with none ahead,
// the next deadline), and a line for anything else due today.

const hoursOf = (min) => (min % 60 ? `${min} min` : `${min / 60} hour${min === 60 ? "" : "s"}`);

export default function NextUpFolder({ exams, now: fixedNow }) {
  const [tick, setTick] = useState(() => fixedNow || new Date());
  useEffect(() => {
    if (fixedNow) return undefined;
    const t = setInterval(() => setTick(new Date()), 30000);
    return () => clearInterval(t);
  }, [fixedNow]);
  const now = fixedNow || tick;
  const next = nextUp(exams, now);
  const alsoToday = groupExams(exams, now).today.filter((x) => !next || x.id !== next.item.id);
  const x = next && next.item;
  const parts = x ? countdownParts(next.at, now) : null;
  return (
    <Folder tone="coral" colors={{ front: "rgb(var(--surface))" }} icon={<Clock size={13} aria-hidden="true" />} label="COMING UP" testId="next-up" className="min-w-0">
      {!x ? (
        <p className="text-sm text-muted py-2">Nothing coming up. Add an exam or a deadline to see a countdown here.</p>
      ) : (
        <>
          <p className="text-[10px] font-black uppercase tracking-[0.08em] text-muted">{next.isExam ? `Next ${x.type.toLowerCase()}` : "Next deadline"}</p>
          <p className="mt-1 text-xl font-black text-ink leading-tight">{x.subjectName ? `${x.subjectName}: ` : ""}{x.title}</p>
          <p className="mt-0.5 text-xs font-bold text-muted">
            {[dateLabel(x.date), x.time ? fmt12(x.time) : null, x.location, x.duration ? hoursOf(Number(x.duration)) : null].filter(Boolean).join(" · ")}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2" role="timer" aria-label={`${parts.days} days, ${parts.hours} hours and ${parts.minutes} minutes to go`}>
            {[[parts.days, "days"], [parts.hours, "hours"], [parts.minutes, "min"]].map(([v, l]) => (
              <div key={l} className="rounded-2xl bg-[rgb(var(--brand)/0.1)] py-2 text-center">
                <p className="text-2xl font-black leading-none tabular-nums text-brand-ink">{v}</p>
                <p className="mt-1 text-[10px] font-black uppercase tracking-wide text-muted">{l}</p>
              </div>
            ))}
          </div>
        </>
      )}
      {alsoToday.length > 0 && (
        <p className="mt-3 rounded-xl bg-[rgb(var(--warn)/0.16)] text-warn-ink px-3 py-2 text-xs font-bold">
          Today: {alsoToday.map((t) => `${t.subjectName ? `${t.subjectName} ` : ""}${t.title}${t.time ? ` at ${fmt12(t.time)}` : ""}`).join(", ")}
        </p>
      )}
    </Folder>
  );
}

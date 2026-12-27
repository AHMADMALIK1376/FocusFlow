import React from "react";
import { ProgressRing } from "../ui";
import { assignmentStats } from "../../features/subjects/subjectHub";

export { assignmentStats };

// A ring with the percentage submitted and a bar split into done / in progress / to do. Nothing for a subject with no assignments.
// `compact`: a smaller ring, for the subject page where everything has to fit the window.
export default function AssignmentProgress({ cards, compact }) {
  const s = assignmentStats(cards);
  if (s.total === 0) return null;
  const width = (n) => `${(n / s.total) * 100}%`;
  const extra = [`${s.todo} to do`, `${s.doing} in progress`, s.overdue ? `${s.overdue} overdue` : null].filter(Boolean).join(" · ");
  return (
    <div data-testid="assignment-progress" className={`flex items-center gap-4 ${compact ? "mb-3" : "mb-4"}`}>
      <ProgressRing value={s.pct} size={compact ? 60 : 84} stroke={compact ? 6 : 8} className="shrink-0">
        <span className={`${compact ? "text-xs" : "text-sm"} font-black text-ink`}>{s.pct}%</span>
      </ProgressRing>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-black text-ink">{s.done} of {s.total} submitted</p>
        <div
          role="img"
          aria-label={`${s.done} done, ${s.doing} in progress, ${s.todo} to do`}
          className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-surface-2"
        >
          <span data-testid="seg-done" className="bg-success" style={{ width: width(s.done) }} />
          <span data-testid="seg-doing" className="bg-info" style={{ width: width(s.doing) }} />
          <span data-testid="seg-todo" className="bg-warn" style={{ width: width(s.todo) }} />
        </div>
        <p className={`mt-1.5 text-xs ${s.overdue ? "text-focus font-bold" : "text-muted"}`}>{extra}</p>
      </div>
    </div>
  );
}

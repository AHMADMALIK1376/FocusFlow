import React from 'react';
import { useNavigate } from 'react-router-dom';
import { MiniFolder, CreditDots, toneOf } from './Folder';
import { attendanceFor, creditDots, toneFor } from '../../../features/dashboard/folderData';
import { fmtRange } from '../../../features/schedule/todayClasses';

const toMin = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : 1e9;
};

// Today's classes: a small folder per class (course code, credit-hour dots, that subject's attendance)
// with the subject, room and teacher beside it and the time at the end of the row. On narrow screens
// the time drops under the subject.
export default function ClassFolderList({ classes, attendance }) {
  const navigate = useNavigate();
  const list = [...(classes || [])].sort((a, b) => toMin(a.startTime) - toMin(b.startTime));

  return (
    <section className="rounded-token-lg bg-surface shadow-neu p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-black uppercase tracking-wider text-ink">Today's classes</h3>
        <button onClick={() => navigate('/routine')} className="text-xs font-black text-brand-ink hover:underline underline-offset-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
          View routine
        </button>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-muted py-6 text-center">No classes today. Enjoy the free day.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {list.map((c, i) => {
            const att = attendanceFor(attendance?.subjects, c);
            const tone = toneFor(i, att?.isAtRisk);
            const accent = toneOf(tone).accent;
            return (
              <li key={`${c.subjectId || c.subject}-${c.startTime}-${i}`} data-testid="class-row" className="group relative">
                <div className="w-full flex items-center gap-3 sm:gap-4">
                  <MiniFolder tone={tone} testId="class-folder">
                    <div className="flex items-center gap-[5px] min-w-0">
                      {c.code && <span className="text-[10px] font-black truncate">{c.code}</span>}
                      <CreditDots count={creditDots(c.creditHours)} color={accent} />
                    </div>
                    <p className="mt-[3px] text-[26px] font-normal leading-none tracking-tight">
                      {att ? `${att.percentage}%` : '—'}
                    </p>
                  </MiniFolder>
                  <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-black text-ink truncate">{c.subject}</p>
                      <p className="text-xs text-muted truncate">
                        {[c.room && `Room ${c.room}`, c.lecturer].filter(Boolean).join(' · ') || 'No room or teacher saved'}
                      </p>
                      {att?.isAtRisk && <p className="text-[11px] font-bold text-focus-ink">Attendance at risk</p>}
                    </div>
                    <p className="shrink-0 text-xs font-black sm:text-right" style={{ color: tone === 'danger' ? 'rgb(var(--focus-ink))' : accent }}>
                      {fmtRange(c.startTime, c.endTime)}
                    </p>
                  </div>
                </div>
                {/* Laid over the row (a button may only hold inline content) */}
                <button
                  type="button"
                  onClick={() => navigate(c.subjectId ? `/subjects/${c.subjectId}` : '/subjects')}
                  aria-label={`Open ${c.subject}`}
                  className="absolute inset-0 rounded-token-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

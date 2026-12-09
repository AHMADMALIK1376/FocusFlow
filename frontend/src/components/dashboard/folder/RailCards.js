import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Circle } from 'lucide-react';
import { Folder } from './Folder';
import { upcomingExams, daysLeftLabel, openAssignments, dueLabel } from '../../../features/dashboard/folderData';

// Next exam: a folder with how many days are left for the nearest one and the few after it.
export function NextExamFolder({ exams }) {
  const navigate = useNavigate();
  const [next, ...after] = upcomingExams(exams);
  // Deadlines only show when there is no exam coming (upcomingExams), and then the folder says so.
  const label = next && next.type === 'deadline' ? 'Next deadline' : 'Next exam';
  return (
    <Folder testId="next-exam-folder" tone="coral" icon={<CalendarClock size={13} strokeWidth={2.4} />} label={label} actionLabel="Open exams and deadlines" onClick={() => navigate('/exams')}>
      {next ? (
        <>
          <span className="inline-flex items-baseline gap-1.5 rounded-full bg-surface px-3 py-1">
            <span className="text-xl font-black text-focus-ink leading-none">{next.daysLeft === 0 ? 'Today' : next.daysLeft}</span>
            {next.daysLeft > 0 && <span className="text-[11px] font-bold text-focus-ink">day{next.daysLeft === 1 ? '' : 's'} left</span>}
          </span>
          <p className="mt-2.5 text-sm font-black truncate">
            {next.title}{next.location ? ` · ${next.location}` : next.subjectName ? ` · ${next.subjectName}` : ''}
          </p>
          {after.length > 0 && (
            <ul className="mt-3 pt-3 border-t border-[rgb(var(--ink)/0.1)] flex flex-col gap-1.5">
              {after.map((e) => (
                <li key={e.id} className="flex justify-between gap-3 text-xs">
                  <span className="truncate opacity-80">{e.title}</span>
                  <span className="shrink-0 font-black">{daysLeftLabel(e.daysLeft)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <p className="text-lg font-black">All clear</p>
          <p className="text-xs opacity-80">No exams or deadlines coming up.</p>
        </>
      )}
    </Folder>
  );
}

// Assignments: the open ones from the board, soonest due first.
export function AssignmentsCard({ tasks }) {
  const navigate = useNavigate();
  const open = openAssignments(tasks);
  const doneCount = (tasks || []).filter((t) => t.completed).length;
  return (
    <section className="rounded-token-lg bg-grad-hero text-on-brand shadow-clay-brand p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="text-sm font-black uppercase tracking-wider">Assignments</h3>
        <button onClick={() => navigate('/projects')} className="text-xs font-black underline underline-offset-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">Board</button>
      </div>
      {open.length === 0 ? (
        <p className="flex items-center gap-2 text-sm font-bold py-2">
          <CheckCircle2 size={17} /> {doneCount ? 'Everything is done.' : 'No assignments yet.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {open.map((t) => (
            <li key={t.id} className="flex items-start gap-2.5">
              <Circle size={17} className="shrink-0 mt-px" />
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{t.title || t.text}</p>
                {dueLabel(t.daysLeft) && (
                  <p className={`flex items-center gap-1.5 text-[11px] font-black ${t.daysLeft != null && t.daysLeft <= 1 ? '' : 'opacity-85'}`}>
                    {t.daysLeft != null && t.daysLeft <= 1 && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-sun" />}
                    {dueLabel(t.daysLeft)}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, BarChart3, School } from 'lucide-react';
import { Folder } from './Folder';
import { attendanceCycle } from '../../../features/dashboard/folderData';
import { dayProgress, fmtRange } from '../../../features/schedule/todayClasses';

const CYCLE_MS = 5000;
const nowMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

// A counter that steps every few seconds (the attendance and class folders show one item at a time).
// It holds still while the pointer is on the folder or the keyboard focus is in it, so the student can
// read it (and a screen reader is not talked over): spread `hold` onto the folder.
function useCycle(length) {
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (length < 2 || held) return undefined;
    const t = setInterval(() => setI((n) => n + 1), CYCLE_MS);
    return () => clearInterval(t);
  }, [length, held]);
  const hold = {
    onMouseEnter: () => setHeld(true),
    onMouseLeave: () => setHeld(false),
    onFocus: () => setHeld(true),
    onBlur: () => setHeld(false),
  };
  return [length ? i % length : 0, hold];
}

const Big = ({ children }) => <p className="text-2xl font-black leading-tight truncate">{children}</p>;
const Link = ({ children }) => <span className="mt-2 inline-block text-xs font-black underline underline-offset-2">{children}</span>;

// Attendance: each subject's own percentage in turn; the folder turns solid red for a subject at risk.
export function AttendanceFolder({ summary }) {
  const navigate = useNavigate();
  const list = attendanceCycle(summary?.subjects);
  const [idx, hold] = useCycle(list.length);
  const s = list[idx];
  const overall = summary?.overallPercentage;
  return (
    <Folder {...hold} testId="attendance-folder" actionLabel="Open attendance" tone={s?.isAtRisk ? 'danger' : 'brand'} icon={<BarChart3 size={13} strokeWidth={2.4} />} label="Attendance"
      badge={list.length > 1 ? <span className="text-[10px] font-bold text-muted-ink">{idx + 1}/{list.length}</span> : null}
      onClick={() => navigate('/attendance')}>
      <div key={s?.id || 'overall'} aria-live="off" className="animate-[fadeIn_0.4s_ease-in-out] motion-reduce:animate-none">
        <Big>{s ? `${s.percentage}%` : overall != null ? `${Math.round(overall)}%` : '—'}</Big>
        <p className="text-xs font-semibold opacity-90 truncate">{s ? `${s.name} attendance` : 'No attendance marked yet'}</p>
      </div>
      <Link>See details</Link>
    </Folder>
  );
}

// Today's class: the class on now, then the next ones, in turn.
export function TodayClassFolder({ classes }) {
  const navigate = useNavigate();
  const [mins, setMins] = useState(nowMinutes);
  useEffect(() => {
    const t = setInterval(() => setMins(nowMinutes()), 30000);
    return () => clearInterval(t);
  }, []);
  const p = dayProgress(classes, mins);
  const [idx, hold] = useCycle(p.upcoming.length);
  const show = p.upcoming[idx];
  const tag = !show ? null : show === p.current ? 'Now' : show === p.next ? 'Next' : 'Later';
  return (
    <Folder {...hold} testId="today-class-folder" actionLabel="Open subjects" tone="sage" icon={<School size={13} strokeWidth={2.4} />} label="Today's class"
      badge={tag ? <span className="rounded-full bg-[rgb(var(--success)/0.16)] px-2 py-px text-[9px] font-black uppercase tracking-wider text-success-ink">{tag}</span> : null}
      onClick={() => navigate('/subjects')}>
      {show ? (
        <div key={idx} className="animate-[fadeIn_0.4s_ease-in-out] motion-reduce:animate-none min-w-0">
          <p className="text-lg font-black leading-tight truncate">{show.subject}</p>
          <p className="text-xs font-bold text-success-ink truncate">
            {fmtRange(show.startTime, show.endTime)}{show.room ? ` · Room ${show.room}` : ''}
          </p>
        </div>
      ) : (
        <div>
          <p className="text-lg font-black leading-tight">{p.allDone ? 'All done' : 'Free day'}</p>
          <p className="text-xs font-bold text-success-ink">{p.allDone ? `${p.total} class${p.total === 1 ? '' : 'es'} today` : 'No classes today'}</p>
        </div>
      )}
      <Link>View classes</Link>
    </Folder>
  );
}

export function CgpaFolder({ cgpa }) {
  const navigate = useNavigate();
  return (
    <Folder testId="cgpa-folder" actionLabel="Open grades" tone="neutral" icon={<Award size={13} strokeWidth={2.4} />} label="CGPA" onClick={() => navigate('/grades')}>
      <Big>{cgpa != null ? Number(cgpa).toFixed(2) : '—'}</Big>
      <p className="text-xs font-semibold text-muted-ink">{cgpa != null ? 'Current CGPA' : 'Add grades to see it'}</p>
      <span className="mt-2 inline-block text-xs font-black text-brand-ink">See details</span>
    </Folder>
  );
}

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { routineItems, ringColours, ringSlices, routineTimeline, untilLabel } from '../../../features/dashboard/folderData';
import { fmt12 } from '../../../features/schedule/todayClasses';

// Items without a colour of their own (or all in the same one) take these, in turn.
const FALLBACK = ['--brand', '--info', '--success', '--warn', '--sage-deep'].map((t) => `rgb(var(${t}))`);
const nowMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

const R = 60;
const C = 2 * Math.PI * R;
const GAP = 3; // px of white between slices, so neighbours never melt into one

// Today's routine as a filled ring (one slice per item, in the colour picked for today) and a short
// timeline below it: the nearest item still to come first, flagged when it is 20 minutes away or less.
export default function RoutineRing({ routines }) {
  const navigate = useNavigate();
  const [mins, setMins] = useState(nowMinutes);
  useEffect(() => {
    const t = setInterval(() => setMins(nowMinutes()), 30000);
    return () => clearInterval(t);
  }, []);

  const items = routineItems(routines);
  const colours = ringColours(items, FALLBACK);
  const slices = ringSlices(items.map((it, i) => ({ ...it, colour: colours[i] })));
  const gap = slices.length > 1 ? GAP : 0;
  const timeline = routineTimeline(slices, mins);
  const done = items.filter((it) => it.done).length;

  return (
    <section className="rounded-token-lg bg-surface shadow-neu p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-black uppercase tracking-wider text-ink">Daily routine</h3>
          <p className="text-xs text-muted mt-0.5">One slice per item today</p>
        </div>
        <button onClick={() => navigate('/routine')} className="text-xs font-black text-brand-ink hover:underline underline-offset-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">Open</button>
      </div>

      <div className="flex justify-center my-3">
        <svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label={`${done} of ${items.length} routine items done today`}>
          <circle cx="75" cy="75" r="68" fill="none" strokeWidth="1.4" strokeDasharray="1 6.2" strokeLinecap="round" style={{ stroke: 'rgb(var(--shade))' }} />
          {slices.length === 0 && <circle cx="75" cy="75" r={R} fill="none" strokeWidth="14" style={{ stroke: 'rgb(var(--surface-2))' }} />}
          {slices.map((s) => (
            <circle key={s.id} data-testid="routine-slice" cx="75" cy="75" r={R} fill="none" strokeWidth="14"
              strokeDasharray={`${Math.max(s.length * C - gap, 0.5)} ${C}`} strokeDashoffset={-s.start * C} transform="rotate(-90 75 75)"
              className="transition-opacity hover:opacity-80" style={{ stroke: s.colour, opacity: s.done ? 1 : 0.92 }}>
              <title>{`${s.activity}${s.time ? ` · ${fmt12(s.time)}` : ''}${s.done ? ' · done' : ''}`}</title>
            </circle>
          ))}
          <text x="75" y="74" textAnchor="middle" fontSize="22" fontWeight="900" style={{ fill: 'rgb(var(--ink))' }}>{done}/{items.length}</text>
          <text x="75" y="92" textAnchor="middle" fontSize="10" fontWeight="700" letterSpacing="1" style={{ fill: 'rgb(var(--muted))' }}>DONE</text>
        </svg>
      </div>

      {timeline.length === 0 ? (
        <p className="text-xs text-muted text-center">Nothing on your routine today.</p>
      ) : (
        <ol className="max-h-[104px] overflow-y-auto pr-1 [scrollbar-width:thin]" aria-label="Routine timeline">
          {timeline.map((it, i) => (
            <li key={it.id} className="flex gap-2.5">
              <span className="flex flex-col items-center pt-1 shrink-0" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: it.colour }} />
                {i < timeline.length - 1 && <span className="w-px flex-1 bg-[rgb(var(--border)/0.35)] mt-0.5" />}
              </span>
              <div className="pb-3 min-w-0">
                <p className={`text-xs font-black truncate ${it.done ? 'text-muted line-through' : 'text-ink'}`}>{it.activity}</p>
                <p className={`text-[11px] font-bold ${it.soon ? 'text-brand-ink' : 'text-muted'}`}>
                  {it.time ? fmt12(it.time) : 'Any time'}
                  {it.done ? ' · Done' : it.minutesUntil != null && it.minutesUntil >= 0 ? ` · ${untilLabel(it.minutesUntil)}` : it.minutesUntil != null ? ' · Earlier' : ''}
                  {it.soon && <span className="ml-1.5 rounded-full bg-[rgb(var(--brand)/0.14)] px-1.5 py-px text-[9px] uppercase tracking-wider">Soon</span>}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

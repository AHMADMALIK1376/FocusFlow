import React, { useEffect, useMemo, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Button, Checkbox, Modal } from '../../components/ui';
import { subjectAPI } from '../../services/api';
import { fmt12, fmtRange } from '../schedule/todayClasses';
import { subjectPayload } from '../subjects/useSubjects';
import { byDay, planClasses, plural, shortDay, standing } from './roomShare';

export default function ClassesModal({ item, owner, onClose, onDone }) {
  const classes = useMemo(() => byDay(item.classes), [item]);
  const [subjects, setSubjects] = useState(null);
  const [off, setOff] = useState([]); // unticked
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  // Ticked to begin with: everything that is neither on my week already nor on top of something else.
  useEffect(() => {
    subjectAPI.getAll().then((all) => {
      const mine = all.filter((s) => !s.isArchived);
      setSubjects(mine);
      setOff(classes.filter((c) => standing(mine, c)));
    }).catch((e) => setProblem(e.message));
  }, [classes]);

  const rows = subjects ? classes.map((c) => ({ c, how: standing(subjects, c) })) : [];
  const clashes = rows.filter((r) => r.how?.clash);
  const picked = rows.filter((r) => !r.how?.mine && !off.includes(r.c)).map((r) => r.c);
  const toggle = (c) => setOff((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c]));

  async function add() {
    setBusy(true);
    try {
      for (const change of planClasses(subjects, picked)) {
        if (change.subject) await subjectAPI.update(change.subject.id, { ...subjectPayload(change.subject), schedule: change.schedule });
        else await subjectAPI.create({ ...change.data, schedule: change.schedule });
      }
      onDone(`${plural(picked.length, 'class', 'classes')} added to your timetable`);
    } catch (e) {
      setProblem(e.message);
      // Some may have been saved: look again, so a second try only adds the rest.
      setSubjects((await subjectAPI.getAll().catch(() => subjects)).filter((s) => !s.isArchived));
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Add these classes" trapFocus>
      <p className="-mt-3 mb-3 text-sm text-muted">From {owner}. Tick the ones you want.</p>
      {clashes.length > 0 && (
        <div className="flex gap-3 p-3 mb-3 rounded-2xl bg-warn/20 text-ink">
          <TriangleAlert size={18} className="shrink-0 text-warn-ink" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-black">{clashes.length === 1 ? 'One class clashes with yours' : `${clashes.length} classes clash with yours`}</p>
            <p>You have {clashes[0].how.clash} on {shortDay(clashes[0].how.day)} at {fmt12(clashes[0].how.start)}.</p>
          </div>
        </div>
      )}
      {!subjects && !problem && <p className="py-6 text-center text-muted">Loading…</p>}
      <ul className="max-h-[45vh] overflow-y-auto divide-y divide-[rgb(var(--ink)/0.07)]">
        {rows.map(({ c, how }, i) => (
          <li key={i} className="flex items-center gap-3 py-2.5 pr-3">
            <span className="w-11 shrink-0 text-sm font-black text-brand-ink">{shortDay(c.day)}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black text-ink break-words">{c.name}</p>
              <p className="text-xs text-muted">{[fmtRange(c.start, c.end), c.room, how?.clash && 'clashes', how?.mine && 'you have this one'].filter(Boolean).join(' · ')}</p>
            </div>
            {!how?.mine && <Checkbox checked={!off.includes(c)} onChange={() => toggle(c)} label={`${c.name}, ${shortDay(c.day)} ${fmt12(c.start)}`} />}
          </li>
        ))}
      </ul>
      {problem && <p role="alert" className="mt-4 text-sm font-bold text-focus-ink">{problem}</p>}
      <div className="flex justify-end gap-2 mt-5">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={add} disabled={busy || !picked.length}>{busy ? 'Adding…' : 'Add to mine'}</Button>
      </div>
    </Modal>
  );
}

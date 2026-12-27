import React, { useEffect, useState } from 'react';
import { Button, Modal } from '../../components/ui';
import { roomShareAPI, subjectAPI } from '../../services/api';
import { plural } from './roomShare';

const NEW = 'new';

export default function CardsModal({ roomId, item, owner, onClose, onDone }) {
  const [subjects, setSubjects] = useState([]);
  const [to, setTo] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { subjectAPI.getAll().then((all) => setSubjects(all.filter((s) => !s.isArchived))).catch(() => {}); }, []);

  async function add() {
    setBusy(true);
    try {
      const subjectId = to === NEW ? (await subjectAPI.create({ name: item.name })).id : to || null;
      setTo(subjectId || ''); // a second try must not make the subject twice
      if (to === NEW) setSubjects((all) => [...all, { id: subjectId, name: item.name }]);
      await roomShareAPI.addCards(roomId, item.id, subjectId);
      onDone(`${plural(item.count, 'card')} added to Flashcards`);
    } catch (e) { setProblem(e.message); setBusy(false); }
  }

  const choices = [{ id: '', name: 'No subject' }, ...subjects, { id: NEW, name: 'New subject' }];
  return (
    <Modal open onClose={onClose} title={`Add “${item.name}”`} trapFocus>
      <p className="-mt-3 text-sm text-muted">{plural(item.count, 'card')} from {owner}. You get your own copy.</p>
      <ul className="mt-4 space-y-2">
        {item.preview.map((front, i) => <li key={i} className="p-3 rounded-2xl bg-surface-2 text-sm font-semibold text-ink break-words line-clamp-3">{front}</li>)}
      </ul>
      <fieldset className="mt-4">
        <legend className="font-black text-ink">Add it to</legend>
        <div className="flex flex-wrap gap-2 mt-2">
          {choices.map((s) => (
            <label key={s.id} className="cursor-pointer">
              <input type="radio" name="subject" className="peer sr-only" checked={to === s.id} onChange={() => setTo(s.id)} />
              <span className="flex items-center min-h-[40px] px-4 rounded-full bg-surface-2 text-ink text-sm font-bold peer-checked:bg-brand/20 peer-checked:text-brand-ink peer-checked:ring-[1.5px] ring-brand/50 peer-focus-visible:ring-2 peer-focus-visible:ring-focus-ring">{s.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {problem && <p role="alert" className="mt-4 text-sm font-bold text-focus-ink">{problem}</p>}
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={add} disabled={busy}>{busy ? 'Adding…' : 'Add to mine'}</Button>
      </div>
    </Modal>
  );
}

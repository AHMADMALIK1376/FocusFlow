import React, { useEffect, useState } from 'react';
import { Button, Checkbox, Modal } from '../../components/ui';
import { flashcardAPI, subjectAPI } from '../../services/api';
import { ItemRow } from './parts';
import { itemText } from './roomShare';

// Pick flashcard decks or the whole week for the sheet. What is on the sheet already is not offered again.
export default function AddModal({ open, onClose, onAdd, already }) {
  const [choices, setChoices] = useState(null);
  const [picked, setPicked] = useState([]);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    let left = false;
    setPicked([]);
    setChoices(null);
    setProblem('');
    Promise.all([flashcardAPI.getDecks(), subjectAPI.getAll()]).then(([decks, subjects]) => {
      if (left) return;
      const classes = subjects.filter((s) => !s.isArchived).reduce((n, s) => n + (s.schedule || []).length, 0);
      setChoices([
        ...decks.filter((d) => d.cardCount > 0).map((d) => ({ kind: 'cards', deckId: d.id, name: d.name, count: d.cardCount })),
        ...(classes ? [{ kind: 'timetable', name: 'My whole week', count: classes }] : []),
      ]);
    }).catch((e) => { if (!left) setProblem(e.message); });
    return () => { left = true; };
  }, [open]);

  const on = (c) => already.some((i) => i.kind === c.kind && (c.kind === 'timetable' || i.deckId === c.deckId || (i.id && i.name === c.name)));
  const list = (choices || []).filter((c) => !on(c));
  const toggle = (c) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));

  return (
    <Modal open={open} onClose={onClose} title="Add to your sheet" trapFocus>
      <p className="-mt-3 mb-3 text-sm text-muted">Pick one or more.</p>
      {problem ? <p role="alert" className="py-6 text-center font-bold text-focus-ink">{problem}</p> : !choices ? <p className="py-6 text-center text-muted">Loading…</p> : !list.length ? (
        <p className="py-6 text-center text-muted">There are no flashcards or classes to add yet.</p>
      ) : (
        <ul className="max-h-[50vh] overflow-y-auto divide-y divide-[rgb(var(--ink)/0.07)]">
          {list.map((c) => (
            <li key={c.deckId || 'week'}>
              <ItemRow item={c} text={itemText(c)}><Checkbox checked={picked.includes(c)} onChange={() => toggle(c)} label={`Add ${c.name}`} /></ItemRow>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-end gap-2 mt-5">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={() => onAdd(picked)} disabled={!picked.length}>Add</Button>
      </div>
    </Modal>
  );
}

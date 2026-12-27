import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, FolderOpen, Image as ImageIcon, Layers, Radio, TriangleAlert, X } from 'lucide-react';
import { Button, Modal, cx } from '../../components/ui';
import { useUser } from '../../components/auth/UserContext';
import { PageLoading } from '../../components/common/LoadingSpinner';
import { roomShareAPI } from '../../services/api';
import AddModal from './AddModal';
import { shrinkPhoto } from './shrinkPhoto';
import { Head, ItemRow, Paper } from './parts';
import { MAX_BYTES, MAX_ITEMS, TIMES, itemText, sizeText, stillGood, toSave } from './roomShare';

const RULES_KEY = 'focusflow:room-share-rules';
const RULES = [
  ['Share only what is yours to share', 'No exam papers, and nothing private about others.'],
  ['Be kind', 'Nothing rude, unsafe or fake.'],
  ['Report what looks wrong', 'You can report a share and block the person.'],
];
// A changed sheet that is not shared yet, kept while the student looks at another page. Gone when the app is closed.
let draft = null; // { who, sheet }
let lastKey = 0;
const withKey = (item) => ({ ...item, key: item.id || `new-${lastKey += 1}` });

function useThumb(file) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file || !file.type.startsWith('image/') || !URL.createObjectURL) return undefined;
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  return url;
}

function SheetItem({ item, onRemove, disabled }) {
  const thumb = useThumb(item.file);
  return (
    <ItemRow item={item} text={itemText(item)} className="bg-surface rounded-2xl shadow-neu-sm">
      {thumb && <img src={thumb} alt="" className="w-14 h-10 rounded-lg object-cover" />}
      <button type="button" onClick={onRemove} disabled={disabled} aria-label={`Remove ${item.name}`} className="w-10 h-10 shrink-0 grid place-items-center rounded-full text-ink hover:bg-focus/10"><X size={16} /></button>
    </ItemRow>
  );
}

export default function SheetScreen() {
  const navigate = useNavigate();
  const { userEmail } = useUser();
  const [sheet, setSheet] = useState(null); // { note, minutes, items, open }
  const [canSendFiles, setCanSendFiles] = useState(true);
  const [problem, setProblem] = useState(null); // { title, text }
  const [adding, setAdding] = useState(false);
  const [rules, setRules] = useState(false);
  const [busy, setBusy] = useState('');
  const [over, setOver] = useState(false);
  const fileRef = useRef(null);
  const photoRef = useRef(null);
  const changed = useRef(false);
  const set = (change) => {
    changed.current = true;
    setSheet((s) => ({ ...s, ...(typeof change === 'function' ? change(s) : change) }));
  };
  useEffect(() => { if (changed.current) draft = { who: userEmail, sheet }; }, [sheet, userEmail]);

  const [tries, setTries] = useState(0);
  useEffect(() => {
    let left = false;
    roomShareAPI.mine().then(({ room, files }) => {
      if (left) return;
      setCanSendFiles(files);
      const kept = draft?.who === userEmail ? draft.sheet : null;
      if (kept) setSheet({ ...kept, open: Boolean(room?.open), items: stillGood(kept.items, room?.items) });
      else setSheet(room ? { note: room.note, minutes: room.minutes, open: room.open, items: room.items.map(withKey) } : { note: '', minutes: 10, open: false, items: [] });
    }).catch((e) => { if (!left) setProblem({ title: 'Room share did not open', text: e.message, whole: true }); });
    return () => { left = true; };
  }, [tries, userEmail]);

  if (problem?.whole) return <><Head title="Your sheet" onBack={() => navigate('/room-share')} /><p role="alert" className="mb-4 text-muted">{problem.text}</p><Button onClick={() => { setProblem(null); setTries((n) => n + 1); }}>Try again</Button></>;
  if (!sheet) return <PageLoading message="Opening your sheet…" />;

  const addItems = (list) => {
    setProblem(sheet.items.length + list.length > MAX_ITEMS ? { title: 'Your sheet is full', text: `It holds up to ${MAX_ITEMS} things.` } : null);
    set((s) => ({ items: [...s.items, ...list.map(withKey)].slice(0, MAX_ITEMS) }));
  };

  async function addFiles(chosen) {
    const list = Array.from(chosen || []);
    if (!list.length || busy) return;
    if (!canSendFiles) {
      setProblem({ title: 'Files are not switched on yet', text: 'You can share text, flashcards and your timetable.' });
      return;
    }
    setBusy('Preparing…');
    const ready = [];
    for (const file of list) ready.push(await shrinkPhoto(file)); // one by one: ten large photos at once are too much for a phone
    setBusy('');
    const good = ready.filter((f) => f.size > 0 && f.size <= MAX_BYTES);
    addItems(good.map((file) => ({ kind: 'file', name: file.name, size: file.size, file })));
    const big = ready.find((f) => f.size > MAX_BYTES);
    if (big) setProblem({ title: 'Too big for the website', text: `${big.name} is ${sizeText(big.size)}. The website takes up to 5 MB a file.` });
  }

  async function openRoom() {
    setRules(false);
    setProblem(null);
    setBusy('Saving…');
    let items = sheet.items;
    try {
      const saved = await roomShareAPI.save({ note: sheet.note, minutes: sheet.minutes, items: items.map(toSave) });
      // From here on the server knows every item, so a second try does not add them twice.
      items = saved.room.items.map((item, i) => ({ ...item, file: items[i].file, deckId: items[i].deckId, key: items[i].key }));
      set({ items, open: saved.room.open });
      const waiting = items.map((item, i) => [item.file, saved.uploads[i]]).filter(([, address]) => address);
      const lost = waiting.find(([file]) => !file);
      if (lost) throw new Error('A file from last time did not arrive. Remove it and add it again.');
      for (let i = 0; i < waiting.length; i += 1) {
        setBusy(`Sending file ${i + 1} of ${waiting.length}…`);
        await roomShareAPI.sendFile(waiting[i][1], waiting[i][0]);
      }
      await roomShareAPI.open();
      changed.current = false;
      draft = null;
      navigate('/room-share/open', { replace: true });
    } catch (e) {
      setBusy('');
      if (e.code === 'ROOM_CLOSED') {
        const good = stillGood(items);
        const lost = items.filter((i) => !good.some((g) => g.key === i.key)).map((i) => i.name);
        set({ items: good, open: false });
        setProblem({ title: 'The room had closed', text: `Its time was up. Your text is still here, so you can open a new room.${lost.length ? ` Add again first: ${lost.join(', ')}.` : ''}` });
        return;
      }
      setProblem({ title: sheet.open ? 'Your changes were not shared' : 'The room did not open', text: e.message });
    }
  }

  function agreeFirst() {
    let seen = false;
    try { seen = Boolean(window.localStorage.getItem(RULES_KEY)); } catch { /* storage blocked: ask each time */ }
    if (seen) openRoom(); else setRules(true);
  }
  function agree() {
    try { window.localStorage.setItem(RULES_KEY, '1'); } catch { /* storage blocked */ }
    openRoom();
  }

  const drop = (e) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files); };
  const paste = (e) => { if (e.clipboardData.files.length && !e.clipboardData.getData('text')) { e.preventDefault(); addFiles(e.clipboardData.files); } };
  const pick = (e) => { addFiles(e.target.files); e.target.value = ''; };
  const ADD = [['File', FolderOpen, () => fileRef.current.click()], ['Photo', ImageIcon, () => photoRef.current.click()], ['Cards', Layers, () => setAdding(true)], ['Timetable', CalendarDays, () => setAdding(true)]];
  const empty = !sheet.note.trim() && !sheet.items.length;

  return (
    <>
      <Head title="Your sheet" subtitle="Type or paste anything, then add your files." onBack={() => navigate(sheet.open ? '/room-share/open' : '/room-share')} />
      <div className="grid lg:grid-cols-[1.35fr_1fr] gap-4 lg:gap-6 items-start">
        <Paper data-keep-page="" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop} className={cx(over && 'ring-2 ring-focus-ring')}>
          <textarea
            aria-label="Your text" value={sheet.note} maxLength={20000} disabled={Boolean(busy)}
            onChange={(e) => set({ note: e.target.value })} onPaste={paste}
            placeholder="Type or paste here"
            rows={Math.max(6, sheet.note.split('\n').length + 1)}
            className="block w-full bg-transparent resize-none outline-none text-base leading-8 text-ink placeholder:text-muted font-medium"
          />
          {sheet.items.length > 0 && (
            <ul className="space-y-2 mt-2">
              {sheet.items.map((item) => (
                <li key={item.key}><SheetItem item={item} disabled={Boolean(busy)} onRemove={() => { setProblem(null); set((s) => ({ items: s.items.filter((x) => x !== item) })); }} /></li>
              ))}
            </ul>
          )}
        </Paper>
        <div className="space-y-4">
          {problem && (
            <div role="alert" className="flex gap-3 p-4 rounded-token-lg bg-warn/20 text-ink">
              <TriangleAlert size={20} className="shrink-0 text-warn-ink" aria-hidden="true" />
              <div className="min-w-0"><p className="font-black break-words">{problem.title}</p><p className="text-sm break-words">{problem.text}</p></div>
            </div>
          )}
          <section className="bg-surface rounded-token-lg shadow-neu p-5">
            <h2 className="text-lg font-black text-ink">Add to your sheet</h2>
            <div className="grid grid-cols-4 gap-2 mt-3">
              {ADD.map(([label, Icon, onClick]) => (
                <button key={label} type="button" onClick={onClick} disabled={Boolean(busy)} className="flex flex-col items-center justify-center gap-1.5 min-h-[66px] rounded-2xl bg-surface-2 text-ink text-[11px] sm:text-xs font-bold hover:-translate-y-0.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
                  <Icon size={18} className="text-brand-ink" aria-hidden="true" />{label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">Up to 5 MB a file. You can also drop files on the sheet.</p>
            <input ref={fileRef} type="file" multiple hidden onChange={pick} data-testid="files" />
            <input ref={photoRef} type="file" accept="image/*" multiple hidden onChange={pick} />
          </section>
          {!sheet.open && (
            <section className="bg-surface rounded-token-lg shadow-neu p-5">
              <h2 id="room-time" className="text-lg font-black text-ink">Keep the room open for</h2>
              <div role="radiogroup" aria-labelledby="room-time" className="flex flex-wrap gap-2 mt-3">
                {TIMES.map((time) => (
                  <button key={time.value} type="button" role="radio" aria-checked={sheet.minutes === time.value} onClick={() => set({ minutes: time.value })}
                    className={cx('min-h-[40px] px-4 rounded-full text-sm font-bold', sheet.minutes === time.value ? 'bg-brand/20 text-brand-ink ring-[1.5px] ring-brand/50' : 'bg-surface-2 text-ink')}>
                    {time.label}
                  </button>
                ))}
              </div>
            </section>
          )}
          <Button full onClick={agreeFirst} disabled={empty || Boolean(busy)}><Radio size={18} aria-hidden="true" />{busy || (sheet.open ? 'Update the room' : 'Open the room')}</Button>
        </div>
      </div>

      <AddModal open={adding} onClose={() => setAdding(false)} onAdd={(list) => { setAdding(false); addItems(list); }} already={sheet.items} />
      <Modal open={rules} onClose={() => setRules(false)} title="Sharing rules" trapFocus>
        <p className="-mt-3 mb-4 text-sm text-muted">You see this once.</p>
        <ul className="space-y-3">
          {RULES.map(([title, text]) => <li key={title}><p className="font-black text-ink">{title}</p><p className="text-sm text-muted">{text}</p></li>)}
        </ul>
        <div className="flex justify-end gap-2 mt-6">
          <Button variant="ghost" onClick={() => setRules(false)}>Cancel</Button>
          <Button onClick={agree}>I agree</Button>
        </div>
      </Modal>
    </>
  );
}

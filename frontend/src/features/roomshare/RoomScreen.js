import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Copy, Download, LogOut, Plus, X } from 'lucide-react';
import { Button, useToast } from '../../components/ui';
import { useUser } from '../../components/auth/UserContext';
import { PageLoading } from '../../components/common/LoadingSpinner';
import { roomShareAPI } from '../../services/api';
import { usePoll } from './usePoll';
import { Head, ItemRow, Message, Outline, Paper } from './parts';
import { firstName, itemText } from './roomShare';
import Picture from './Picture';
import CardsModal from './CardsModal';
import ClassesModal from './ClassesModal';
import ReportModal from './ReportModal';

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

export default function RoomScreen() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { userName } = useUser();
  const [room, setRoom] = useState(null); // { status: waiting | in | no, owner, note, items }
  const [closed, setClosed] = useState(false);
  const [problem, setProblem] = useState('');
  const [adding, setAdding] = useState(null); // the cards or timetable being added
  const [added, setAdded] = useState([]);
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const home = () => navigate('/room-share');
  const again = () => navigate('/room-share/join');

  usePoll(async () => {
    try {
      setRoom(await roomShareAPI.room(roomId));
      setProblem('');
    } catch (e) {
      if (e.code === 'ROOM_CLOSED') setClosed(true);
      else setProblem(e.message); // a short disconnection: the place is kept and the next try goes on
    }
  }, room?.status === 'in' ? 8000 : 3000, !closed && room?.status !== 'no');

  const owner = room?.owner || 'the person sharing';
  async function leave() {
    await roomShareAPI.leave(roomId).catch(() => {});
    home();
  }
  async function save(items) {
    setBusy(true);
    try {
      for (const [i, item] of items.entries()) {
        if (i) await wait(800); // browsers drop downloads that start at the same moment
        const { url } = await roomShareAPI.link(roomId, item.id);
        const a = document.createElement('a');
        a.href = url;
        a.download = item.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (e) { toast(e.message, { tone: 'focus' }); }
    setBusy(false);
  }
  async function copy() {
    try { await navigator.clipboard.writeText(room.note); toast('Copied', { tone: 'success' }); } catch { toast('Your browser did not allow it. Select the text and copy it.', { tone: 'warn' }); }
  }
  const done = (message) => { setAdded((a) => [...a, adding.id]); setAdding(null); toast(message, { tone: 'success' }); };

  if (closed) {
    return (
      <Message title="This room has closed" actions={<><Button onClick={again}>Enter another code</Button><Button variant="neu" onClick={home}>Done</Button></>}>
        <p>Ask {owner} to open it again if you still need something.</p>
      </Message>
    );
  }
  if (!room) return problem ? <><Head title="Room share" onBack={home} /><p role="alert" className="text-muted">{problem}</p></> : <PageLoading message="Asking to join…" />;
  if (room.status === 'no') {
    return (
      <Message title="You weren't let in" actions={<><Button onClick={again}>Ask again</Button><Button variant="neu" onClick={home}>Back</Button></>}>
        <p>{owner} said no this time. If you are in the room, talk to {owner} and ask again.</p>
      </Message>
    );
  }
  if (room.status !== 'in') {
    return (
      <Message rings title={`Waiting for ${owner}`} actions={<Button variant="neu" onClick={leave}><X size={16} aria-hidden="true" />Stop waiting</Button>}>
        <p>{owner} has to let you in. They can see your first name, {firstName(userName)}.</p>
        <p>It opens by itself. Keep this page open.</p>
      </Message>
    );
  }

  const files = room.items.filter((i) => i.kind === 'file');
  return (
    <>
      <Head title={`${owner}'s sheet`} subtitle={`You can read it and take copies. Only ${owner} can change it.`} onBack={home}>
        {files.length > 1 && <Outline disabled={busy} onClick={() => save(files)}><Download size={15} aria-hidden="true" />Download all</Outline>}
      </Head>
      {problem && <p role="alert" className="mb-4 p-3 rounded-2xl bg-warn/20 text-sm font-bold text-ink">{problem}</p>}
      <div className="grid lg:grid-cols-[1.35fr_1fr] gap-4 lg:gap-6 items-start">
        <Paper>
          {room.note.trim() && (
            <>
              <p data-testid="note" className="whitespace-pre-wrap break-words text-base leading-8 text-ink font-medium">{room.note}</p>
              <Outline onClick={copy} className="mt-2 bg-surface"><Copy size={15} aria-hidden="true" />Copy text</Outline>
            </>
          )}
          <div className="flex flex-wrap gap-3 mt-3">
            {files.filter((f) => f.picture).map((f) => <Picture key={f.id} roomId={roomId} item={f} />)}
          </div>
        </Paper>
        <div className="space-y-3">
          {room.items.map((item) => (
            <ItemRow key={item.id} item={item} text={itemText(item)} className="bg-surface rounded-token-md shadow-neu-sm">
              {item.kind === 'file'
                ? <Outline disabled={busy} aria-label={`Download ${item.name}`} onClick={() => save([item])} className="!px-3"><Download size={15} aria-hidden="true" />Download</Outline>
                : added.includes(item.id)
                  ? <span className="flex items-center gap-1.5 text-sm font-bold text-success-ink"><Check size={15} aria-hidden="true" />Added</span>
                  : <Outline aria-label={`Add ${item.name} to mine`} onClick={() => setAdding(item)} className="!px-3"><Plus size={15} aria-hidden="true" />Add to mine</Outline>}
            </ItemRow>
          ))}
          <Button full variant="neu" onClick={leave}><LogOut size={16} aria-hidden="true" />Leave the room</Button>
          <button type="button" onClick={() => setReporting(true)} className="block mx-auto px-3 py-2 text-sm font-semibold text-muted underline underline-offset-2">Report or block</button>
        </div>
      </div>
      {adding?.kind === 'cards' && <CardsModal roomId={roomId} item={adding} owner={owner} onClose={() => setAdding(null)} onDone={done} />}
      {adding?.kind === 'timetable' && <ClassesModal item={adding} owner={owner} onClose={() => setAdding(null)} onDone={done} />}
      {reporting && <ReportModal roomId={roomId} owner={owner} onClose={() => setReporting(false)} onDone={(blocked) => { setReporting(false); toast(blocked ? `${owner} is blocked` : 'Report sent', { tone: 'success' }); if (blocked) home(); }} />}
    </>
  );
}

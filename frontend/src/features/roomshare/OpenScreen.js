import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Pencil, X } from 'lucide-react';
import { Button } from '../../components/ui';
import { PageLoading } from '../../components/common/LoadingSpinner';
import { roomShareAPI } from '../../services/api';
import { usePoll } from './usePoll';
import { Head, Message, Outline, QrCode } from './parts';
import { joinAddress, plural } from './roomShare';

const CODE_MS = 15000;

const Initial = ({ name, className }) => (
  <span aria-hidden="true" className={`grid place-items-center shrink-0 rounded-full font-black uppercase ${className}`}>{Array.from(name)[0]}</span>
);

// Empties over the 15 seconds that a code lasts.
function CodeRing({ code, left }) {
  const line = 2 * Math.PI * 15;
  return (
    <svg key={code} aria-hidden="true" viewBox="0 0 36 36" className="w-10 h-10 sm:w-14 sm:h-14 -rotate-90 shrink-0" fill="none" strokeWidth="4">
      <circle cx="18" cy="18" r="15" className="stroke-on-brand/30" />
      <circle cx="18" cy="18" r="15" className="stroke-on-brand" strokeLinecap="round" strokeDasharray={line}>
        <animate attributeName="stroke-dashoffset" from={line * (1 - left / CODE_MS)} to={line} dur={`${left}ms`} fill="freeze" begin="indefinite" ref={(el) => el?.beginElement?.()} />
      </circle>
    </svg>
  );
}

// A screen that goes dark takes the code with it. Not every browser can keep it on.
function useScreenOn(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return undefined;
    let lock;
    let ended = false;
    const hold = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((l) => { if (ended) l.release(); else lock = l; }).catch(() => {});
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => { ended = true; document.removeEventListener('visibilitychange', hold); lock?.release().catch(() => {}); };
  }, [on]);
}

export default function OpenScreen() {
  const navigate = useNavigate();
  const [room, setRoom] = useState(null);
  const [ended, setEnded] = useState(null); // how many people had it
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const joined = useRef(0);
  const seen = useRef(false);

  const show = useCallback((next) => {
    if (next?.open) {
      seen.current = true;
      joined.current = next.joined.length;
      setRoom(next);
      setProblem('');
      return next.changesInMs + 100;
    }
    if (seen.current) setEnded(joined.current);
    else navigate('/room-share/sheet', { replace: true });
    return null;
  }, [navigate]);

  usePoll(async () => {
    try {
      return show((await roomShareAPI.mine()).room);
    } catch (e) {
      setProblem(e.message);
      return null;
    }
  }, 3000, ended === null);
  useScreenOn(Boolean(room) && ended === null);

  async function answer(people, letIn) {
    setBusy(true);
    try { show((await roomShareAPI.answer(people.map((p) => p.id), letIn)).room); } catch (e) { setProblem(e.message); }
    setBusy(false);
  }
  async function stop() {
    setBusy(true);
    try { await roomShareAPI.close(); setEnded(joined.current); } catch (e) { setProblem(e.message); }
    setBusy(false);
  }

  if (ended !== null) {
    return (
      <Message title={ended ? `Shared with ${plural(ended, 'person', 'people')}` : 'The room is closed'}
        actions={<><Button onClick={() => navigate('/room-share/sheet')}>Share again</Button><Button variant="neu" onClick={() => navigate('/room-share')}>Done</Button></>}>
        <p>The room is closed. Nobody new can get your things now.</p>
      </Message>
    );
  }
  if (!room) return problem ? <><Head title="Room share" onBack={() => navigate('/room-share')} /><p role="alert" className="text-muted">{problem}</p></> : <PageLoading message="Opening the room…" />;

  return (
    <>
      <Head title="Room is open" subtitle="Keep this page open. Everyone needs to see the code." onBack={() => navigate('/room-share')}>
        <Outline onClick={() => navigate('/room-share/sheet')}><Pencil size={15} aria-hidden="true" />Edit sheet</Outline>
      </Head>
      {problem && <p role="alert" className="mb-4 p-3 rounded-2xl bg-warn/20 text-sm font-bold text-ink">{problem}</p>}
      <div className="grid lg:grid-cols-[1.35fr_1fr] gap-4 lg:gap-6 items-start">
        <section className="bg-grad-hero text-on-brand rounded-token-lg shadow-clay-brand p-5 sm:p-7 flex flex-col items-center gap-4">
          <div className="w-full max-w-[264px] sm:max-w-[370px] p-4 sm:p-6 rounded-[28px] bg-highlight">
            <QrCode text={joinAddress(room.code)} label="QR code that opens this room" />
          </div>
          <div className="flex items-center justify-center gap-4 sm:gap-8">
            <p data-testid="code" aria-label={`Code ${room.code.split('').join(' ')}`} className="text-5xl sm:text-7xl font-black tabular-nums tracking-wide leading-none whitespace-nowrap">{room.code.slice(0, 3)} {room.code.slice(3)}</p>
            <CodeRing code={room.code} left={room.changesInMs} />
          </div>
          <p className="text-center text-sm sm:text-base font-semibold">Scan it, or type the six digits in Room share</p>
        </section>
        <div className="space-y-4">
          <section className="bg-surface rounded-token-lg shadow-neu p-5">
            <div className="flex items-center justify-between gap-2 min-h-[40px]">
              <h2 className="text-lg font-black text-ink">Wants to join</h2>
              {room.waiting.length > 1 && <Outline disabled={busy} onClick={() => answer(room.waiting, true)} className="!px-3">Let everyone in</Outline>}
            </div>
            <div aria-live="polite">
              {!room.waiting.length && <p className="text-sm text-muted">Nobody is waiting right now.</p>}
              <ul className="space-y-2 mt-1">
                {room.waiting.map((p) => (
                  <li key={p.id} className="flex items-center gap-2">
                    <Initial name={p.name} className="w-8 h-8 text-sm bg-info text-on-info" />
                    <span className="flex-1 min-w-0 font-black text-ink text-sm break-words">{p.name}</span>
                    <Button size="sm" variant="neu" disabled={busy} aria-label={`No, not ${p.name}`} onClick={() => answer([p], false)}>No</Button>
                    <Button size="sm" variant="soft" disabled={busy} aria-label={`Let ${p.name} in`} onClick={() => answer([p], true)}>Let in</Button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <section className="bg-surface rounded-token-lg shadow-neu p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-black text-ink">{plural(room.joined.length, 'person', 'people')} joined</h2>
              <span className="flex items-center gap-1.5 text-sm text-muted whitespace-nowrap"><Clock size={14} aria-hidden="true" />{Math.max(1, Math.ceil(room.endsInMs / 60000))} min left</span>
            </div>
            <ul className="flex flex-wrap gap-2 mt-3 empty:hidden">
              {room.joined.map((p) => (
                <li key={p.id} className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-success/15 text-success-ink text-sm font-bold min-w-0">
                  <Initial name={p.name} className="w-6 h-6 text-[11px] bg-success text-on-success" /><span className="min-w-0 break-words">{p.name}</span>
                </li>
              ))}
            </ul>
          </section>
          <Button full variant="neu" onClick={stop} disabled={busy}><X size={16} aria-hidden="true" />Stop sharing</Button>
        </div>
      </div>
    </>
  );
}

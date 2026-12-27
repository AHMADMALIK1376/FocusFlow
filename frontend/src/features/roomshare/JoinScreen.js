import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { QrCode, TriangleAlert } from 'lucide-react';
import { Button, cx } from '../../components/ui';
import { useUser } from '../../components/auth/UserContext';
import { roomShareAPI } from '../../services/api';
import { forgetPage } from '../../services/afterSignIn';
import { Head } from './parts';
import { digitsOnly, firstName } from './roomShare';

export default function JoinScreen() {
  const navigate = useNavigate();
  const { userName } = useUser();
  const [params] = useSearchParams();
  const scanned = digitsOnly(params.get('code'));
  const [code, setCode] = useState(scanned);
  const [focused, setFocused] = useState(false);
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const fromScan = scanned.length === 6 && !problem;

  useEffect(() => { forgetPage(); if (scanned.length < 6) input.current?.focus(); }, [scanned]);

  async function ask(e) {
    e.preventDefault();
    if (code.length < 6 || busy) return;
    setBusy(true);
    try {
      const { roomId } = await roomShareAPI.join(code);
      navigate(`/room-share/room/${roomId}`, { replace: true });
    } catch (err) {
      setBusy(false);
      setCode('');
      setProblem(err.code === 'WRONG_CODE'
        ? { title: 'That code did not work', text: 'It may be old, because it changes every 15 seconds. Look at the screen again and type the new one.' }
        : { title: 'You could not join', text: err.message });
      input.current?.focus();
    }
  }

  return (
    <>
      <Head title="Get from room" subtitle={fromScan ? 'You are joining the room you scanned.' : 'Type the six digits shown on the screen or phone in your room.'} onBack={() => navigate('/room-share')} />
      <form onSubmit={ask} className="max-w-[560px] mx-auto bg-surface rounded-token-lg shadow-neu px-4 py-6 sm:p-8 flex flex-col items-center gap-5">
        {problem && (
          <div role="alert" className="self-stretch flex gap-3 p-4 rounded-2xl bg-warn/20 text-ink">
            <TriangleAlert size={20} className="shrink-0 text-warn-ink" aria-hidden="true" />
            <div><p className="font-black">{problem.title}</p><p className="text-sm">{problem.text}</p></div>
          </div>
        )}
        {fromScan && <p className="text-center text-sm"><b className="block font-black text-ink">The code is filled in</b><span className="text-muted">You scanned it, so just ask to join.</span></p>}
        <label htmlFor="room-code" className="font-black text-ink">Room code</label>
        <div className="relative w-full max-w-[430px]">
          <div aria-hidden="true" className="grid grid-cols-6 gap-1.5 sm:gap-2.5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span key={i} className={cx('grid place-items-center h-14 sm:h-[74px] rounded-2xl bg-surface-2 shadow-neu-inset text-2xl sm:text-4xl font-black text-ink', focused && i === Math.min(code.length, 5) && 'ring-2 ring-focus-ring')}>{code[i] || ''}</span>
            ))}
          </div>
          <input ref={input} id="room-code" value={code} onChange={(e) => setCode(digitsOnly(e.target.value))} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            inputMode="numeric" autoComplete="one-time-code" className="absolute inset-0 w-full h-full opacity-0 cursor-text text-base" />
        </div>
        <Button type="submit" disabled={code.length < 6 || busy} className="w-full sm:w-auto sm:min-w-[230px]">{busy ? 'Asking…' : 'Ask to join'}</Button>
        <p className="text-sm text-muted text-center">The person sharing will see your first name, {firstName(userName)}.</p>
      </form>
      <p className="flex items-center justify-center gap-2.5 max-w-[560px] mx-auto mt-4 px-2 text-sm text-muted">
        <QrCode size={18} className="shrink-0" aria-hidden="true" />On a phone, point your camera at the QR code. This page opens with the code filled in.
      </p>
    </>
  );
}

// What happened during the test, kept on this phone and sent on as plain text.
import { useCallback, useEffect, useRef, useState } from 'react';
import { readJson, writeJson } from '@/lib/storage';

const KEY = 'room-test';
const two = (n) => String(n).padStart(2, '0');
export const clock = (ms) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };

export function report({ phone, status, lines, heard }) {
  const closed = Object.values(heard).sort((a, b) => a.first - b.first)
    .map((h) => `${clock(h.first)} to ${clock(h.last)}: heard ${h.times} times, strongest ${h.strongest} dBm`);
  return [
    `Room share test, ${phone}`,
    `Bluetooth ${status.bluetooth ? 'on' : 'off'}, Wi-Fi ${status.wifi ? 'on' : 'off'}, can send the signal: ${status.canSignal ? 'yes' : 'no'}, Google services: ${status.google ? 'yes' : 'no'}`,
    '', 'What happened:', ...(lines.length ? lines.map((l) => `${clock(l.at)} [${l.place}] ${l.text}`) : ['nothing yet']),
    '', 'Heard by "Receive nearby":', ...(closed.length ? closed : ['nothing yet']),
  ].join('\n');
}

export function useLog(place) {
  const [lines, setLines] = useState([]);
  const where = useRef(place);
  useEffect(() => { where.current = place; }, [place]);
  useEffect(() => { readJson(KEY).then((saved) => { if (saved) setLines((now) => [...saved, ...now]); }); }, []);
  const add = useCallback((text) => setLines((old) => {
    const next = [...old, { at: Date.now(), place: where.current, text }].slice(-300);
    writeJson(KEY, next);
    return next;
  }), []);
  const clear = useCallback(() => { setLines([]); writeJson(KEY, []); }, []);
  return { lines, add, clear };
}

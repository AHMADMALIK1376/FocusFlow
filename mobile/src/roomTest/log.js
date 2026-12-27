// What happened during the test, kept on this phone and sent on as plain text.
import { useCallback, useEffect, useRef, useState } from 'react';
import { readJson, writeJson } from '@/lib/storage';

const KEY = 'room-test';
const two = (n) => String(n).padStart(2, '0');
export const clock = (ms) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };

// Adds one hearing of a signal to the totals of the place the phone is in.
export function addSignal(all, place, name, strength) {
  const key = `${place}, ${name}`;
  const s = all[key] || { times: 0, sum: 0, strongest: strength, weakest: strength };
  return { ...all, [key]: { times: s.times + 1, sum: s.sum + strength, strongest: Math.max(s.strongest, strength), weakest: Math.min(s.weakest, strength) } };
}

export function report({ phone, status, lines, heard, signals }) {
  const closed = Object.values(heard).sort((a, b) => a.first - b.first).flatMap((h) => Object.entries(h.places)
    .map(([place, p]) => `[${place}] ${h.name}: ${clock(p.first)} to ${clock(p.last)}, heard ${p.times} times, strongest ${p.strongest} dBm`));
  const open = Object.entries(signals).map(([key, s]) => `[${key}] heard ${s.times} times, average ${Math.round(s.sum / s.times)}, strongest ${s.strongest}, weakest ${s.weakest} dBm`);
  return [
    `Room share test, ${phone}`,
    `Bluetooth ${status.bluetooth ? 'on' : 'off'}, Wi-Fi ${status.wifi ? 'on' : 'off'}, can send the signal: ${status.canSignal ? 'yes' : 'no'}, Google services: ${status.google ? 'yes' : 'no'}`,
    '', 'What happened:', ...(lines.length ? lines.map((l) => `${clock(l.at)} [${l.place}] ${l.text}`) : ['nothing yet']),
    '', 'Signal while looking:', ...(open.length ? open : ['nothing yet']),
    '', 'Heard by "Receive nearby":', ...(closed.length ? closed : ['nothing yet']),
  ].join('\n');
}

export function useLog(place) {
  const [lines, setLines] = useState([]);
  const where = useRef(place);
  const signals = useRef({});
  useEffect(() => { where.current = place; }, [place]);
  useEffect(() => { readJson(KEY).then((saved) => { if (saved) setLines((now) => [...saved, ...now]); }); readJson(`${KEY}-signals`).then((s) => { signals.current = { ...s, ...signals.current }; }); }, []);
  useEffect(() => { const save = setInterval(() => writeJson(`${KEY}-signals`, signals.current), 5000); return () => clearInterval(save); }, []);
  const signal = useCallback((name, strength) => { signals.current = addSignal(signals.current, where.current, name, strength); }, []);
  const add = useCallback((text) => setLines((old) => {
    const next = [...old, { at: Date.now(), place: where.current, text }].slice(-300);
    writeJson(KEY, next);
    return next;
  }), []);
  const clear = useCallback(() => { setLines([]); writeJson(KEY, []); signals.current = {}; writeJson(`${KEY}-signals`, {}); }, []);
  return { lines, add, clear, signal, signals };
}

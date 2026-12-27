// One phone in the test: either sharing a room or getting into one. Room is the native part (modules/room).
import { useCallback, useEffect, useRef, useState } from 'react';
import { CODE_SECONDS, firstCode, knock, megabytesPerSecond, mergeRoom, nextCode, readMessage } from '@/lib/room';

export const FILES = [1, 5, 50]; // MB
const SPEED = { 1: 'slow (Bluetooth)', 2: 'medium', 3: 'fast (direct Wi-Fi)' };

export function useRoom(Room, log) {
  const [rooms, setRooms] = useState([]);
  const [open, setOpen] = useState(null); // sharing: { id, code, text }
  const [people, setPeople] = useState([]); // sharing: who is in
  const [link, setLink] = useState(null); // getting: { endpoint, name, state, text, files }
  const [files, setFiles] = useState({}); // moving now or done, by the phone's own number for each
  const me = useRef({ sharing: null, codes: null, wrong: {}, inside: {}, started: {}, asked: 0, heard: {} });

  const say = useCallback((endpoint, message) => Room.say(endpoint, JSON.stringify(message)).catch((e) => log(`Message not sent: ${e.message}`)), [Room, log]);

  // Sharing: someone asks to come in, or asks for a file. Nobody gets anything before the right code.
  const answer = useCallback((endpoint, m) => {
    const my = me.current;
    if (m.t === 'join') {
      const verdict = knock(my.codes, my.wrong[endpoint] || 0, m.code);
      const name = String(m.name || 'Someone').slice(0, 40);
      if (verdict !== 'in') {
        my.wrong[endpoint] = (my.wrong[endpoint] || 0) + 1;
        log(`${name} typed a wrong code`);
        say(endpoint, { t: 'no', locked: verdict === 'locked' });
        return;
      }
      my.inside[endpoint] = name;
      setPeople(Object.values(my.inside));
      log(`${name} joined`);
      say(endpoint, { t: 'ok', text: my.sharing.text, files: FILES });
    } else if (m.t === 'get' && my.inside[endpoint] && FILES.includes(m.megabytes)) {
      Room.sendTestFile(endpoint, m.megabytes).catch((e) => log(`File not sent: ${e.message}`));
    }
  }, [Room, log, say]);

  // Getting: the sharer's answer.
  const hear = useCallback((endpoint, m) => {
    if (m.t === 'ok') {
      log('Joined, the text arrived');
      setLink((l) => l && { ...l, state: 'in', text: String(m.text || ''), files: Array.isArray(m.files) ? m.files : [] });
    } else if (m.t === 'no') {
      log(m.locked ? 'Too many wrong codes' : 'Wrong code');
      setLink((l) => l && { ...l, state: m.locked ? 'locked' : 'wrong' });
    }
  }, [log]);

  useEffect(() => {
    const subs = [
      Room.addListener('onRoom', (found) => {
        const { heard } = me.current;
        if (found.id && !heard[found.id]) {
          heard[found.id] = true;
          log(`Found ${found.name}'s room${found.strength != null ? `, signal ${found.strength} dBm` : ''}`);
        }
        setRooms((r) => mergeRoom(r, found));
      }),
      Room.addListener('onPeer', (p) => {
        const my = me.current;
        if (p.state === 'speed') log(`Connection speed: ${SPEED[p.quality] || 'not known'}`);
        if (p.state === 'failed') log(`Could not connect (${p.error})`);
        if (p.state === 'gone' && my.inside[p.endpoint]) log(`${my.inside[p.endpoint]} left`);
        if (p.state === 'gone' || p.state === 'failed') {
          delete my.inside[p.endpoint];
          setPeople(Object.values(my.inside));
        }
        if (my.sharing) return;
        if (p.state === 'here') { log('Connected, waiting for the code'); setLink((l) => l && { ...l, state: 'code' }); }
        if (p.state === 'gone') { log('The connection ended'); setLink((l) => l && { ...l, state: 'gone' }); }
        if (p.state === 'failed') setLink((l) => l && { ...l, state: 'failed' });
      }),
      Room.addListener('onText', ({ endpoint, text }) => {
        const m = readMessage(text);
        if (m) (me.current.sharing ? answer : hear)(endpoint, m);
      }),
      Room.addListener('onFile', (f) => {
        const my = me.current;
        // The one who asked counts from the tap, so waiting is part of the time.
        const start = my.started[f.id] || (f.incoming && my.asked) || Date.now();
        my.started[f.id] = start;
        const ms = Date.now() - start;
        const size = `${Math.round(f.total / 1048576)} MB`;
        const who = my.inside[f.endpoint];
        if (f.state === 'done') log(`${f.incoming ? 'Got' : 'Sent'} ${size}${who ? ` to ${who}` : ''} in ${(ms / 1000).toFixed(1)} s, ${megabytesPerSecond(f.total, ms)} MB a second`);
        if (f.state === 'failed') log(`${size} stopped halfway`);
        setFiles((all) => ({ ...all, [f.id]: { ...f, size, who } }));
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [Room, log, answer, hear]);

  const sharing = Boolean(open);
  useEffect(() => {
    if (!sharing) return undefined;
    const timer = setInterval(() => {
      const my = me.current;
      my.codes = nextCode(my.codes, Room.newCode);
      setOpen((o) => o && { ...o, code: my.codes.now });
    }, CODE_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [sharing, Room]);

  const stop = useCallback(async () => {
    Object.assign(me.current, { sharing: null, wrong: {}, inside: {}, started: {}, heard: {} });
    setOpen(null); setPeople([]); setLink(null); setRooms([]); setFiles({});
    await Room.close().catch(() => {});
  }, [Room]);

  const share = useCallback(async (name, text) => {
    await stop();
    const id = Room.newRoomId();
    const my = me.current;
    my.codes = firstCode(Room.newCode);
    my.sharing = { id, text };
    try {
      await Room.open(id, name);
      const error = await Room.startSignal(id, name);
      log(error ? `Room open, but this phone cannot send the signal (${error})` : 'Room open, signal on');
      setOpen({ id, code: my.codes.now, text });
    } catch (e) { log(`Room not opened: ${e.message}`); await stop(); }
  }, [Room, log, stop]);

  const look = useCallback(async () => {
    await stop();
    try { await Room.look(); log('Looking for rooms'); } catch (e) { log(`Cannot look for rooms: ${e.message}`); }
  }, [Room, log, stop]);

  const accept = useCallback(async (room, name) => {
    setLink({ endpoint: room.endpoint, name: room.name, state: 'connecting' });
    try {
      await Room.stopLooking(); // looking and connecting at once is slow
      await Room.join(room.endpoint, name);
    } catch (e) { log(`Could not connect: ${e.message}`); setLink((l) => l && { ...l, state: 'failed' }); }
  }, [Room, log]);

  const enter = useCallback((code, name) => say(link.endpoint, { t: 'join', code, name }), [say, link]);
  const get = useCallback((megabytes) => { me.current.asked = Date.now(); say(link.endpoint, { t: 'get', megabytes }); }, [say, link]);

  return { rooms, open, people, link, files: Object.values(files), share, look, accept, enter, get, stop };
}

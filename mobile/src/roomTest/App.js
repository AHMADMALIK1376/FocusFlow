// The small test app for Room share: does the signal stay in the room, does the notification come, and how fast do
// files go with no internet. Built on its own (EXPO_PUBLIC_ROOM_TEST=1, see app.config.js), never part of FocusFlow.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, PermissionsAndroid, Platform, ScrollView, View } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import * as Clipboard from 'expo-clipboard';
import { useFonts } from 'expo-font';
import { useKeepAwake } from 'expo-keep-awake';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { canReceiveClosed, cleanCode, permissionsFor } from '@/lib/room';
import { readJson, writeJson } from '@/lib/storage';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { GUTTER } from '@/theme/tokens';
import Button from '@/ui/Button';
import { Field } from '@/ui/Field';
import Txt from '@/ui/Txt';
import { Card, Pill, Row, Segments, Switch } from '@/ui/bits';
import { clock, report, useLog } from './log';
import { useRoom } from './useRoom';

const Room = requireOptionalNativeModule('Room');
const LINK = 'roomtest://room/';
const PLACES = ['Same room', 'Next room', 'Corridor', 'Far away'];
const TROUBLE = { bluetooth: 'Bluetooth is off. Turn it on.', wifi: 'Wi-Fi is off. Turn it on: it does not need to be connected to anything.', google: 'Google Play services is missing on this phone.', location: 'Location is off. This Android version needs it on to find phones.' };
const LINKS = { connecting: 'Connecting...', wrong: 'That code is wrong or old. Type the one on the screen now.', locked: 'Too many wrong codes. Go back and accept again.', gone: 'The connection ended.', failed: 'Could not connect. Go back and try again.' };

function Test() {
  useKeepAwake();
  const t = useTheme();
  const [name, setName] = useState('');
  const [place, setPlace] = useState(PLACES[0]);
  const [side, setSide] = useState('get');
  const [text, setText] = useState('Quiz 3 is on Monday, chapters 4 to 6.');
  const [code, setCode] = useState('');
  const [receive, setReceive] = useState(false); // what was chosen
  const [deaf, setDeaf] = useState(false); // chosen, but the phone is not listening
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(0);
  const listened = useRef(0);
  const [status, setStatus] = useState({});
  const [allowed, setAllowed] = useState(true);
  const [heard, setHeard] = useState({});
  const [copied, setCopied] = useState(false);
  const { lines, add, clear, signal, signals } = useLog(place);
  const room = useRoom(Room, add, signal);
  const me = name.trim() || 'Someone';

  const check = useCallback(async () => {
    setStatus(await Room.status());
    setHeard(JSON.parse(await Room.heard()));
  }, []);

  const ask = useCallback(async () => {
    const answers = await PermissionsAndroid.requestMultiple(permissionsFor(Platform.Version));
    const ok = Object.values(answers).every((a) => a === PermissionsAndroid.RESULTS.GRANTED);
    setAllowed(ok);
    return ok;
  }, []);

  const listen = useCallback(async (on) => {
    listened.current = Date.now();
    try {
      const error = await Room.receive(on, LINK);
      setDeaf(on && Boolean(error));
      if (error) add(`Receive nearby is not listening (${error})`);
    } catch (e) { setDeaf(on); add(`Receive nearby is not listening: ${e.message}`); }
  }, [add]);

  const turnReceive = async (on) => {
    if (on && !(await ask())) return;
    setReceive(on);
    writeJson('room-receive', on);
    add(`Receive nearby ${on ? 'on' : 'off'}`);
    listen(on);
  };

  const move = (p) => { setPlace(p); writeJson('room-place', p); Room.setPlace(p); };

  useEffect(() => {
    Promise.all([readJson('room-name'), readJson('room-place'), readJson('room-receive')]).then(([n, p, on]) => {
      if (n) setName(n);
      setPlace(p || PLACES[0]);
      Room.setPlace(p || PLACES[0]);
      setReceive(Boolean(on));
      setReady(true);
    });
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  // A restart of the phone, or turning Bluetooth off, ends the listening. So it starts again each time the app is opened.
  useEffect(() => {
    if (!ready) return undefined;
    const wake = () => { check(); if (receive && Date.now() - listened.current > 10000) listen(true); };
    wake();
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') wake(); });
    return () => app.remove();
  }, [ready, receive, check, listen]);

  const { look, stop, share } = room;
  const start = useCallback(async (which) => {
    if (!(await ask())) return;
    await check();
    setCode('');
    if (which === 'share') share(me, text); else look();
  }, [ask, check, share, look, me, text]);

  // A tap on the notification opens the app here.
  useEffect(() => {
    if (!ready) return undefined;
    const opened = (url) => { if (url?.startsWith(LINK)) { add('Opened from the notification'); setSide('get'); ask().then((ok) => ok && look()); } };
    Linking.getInitialURL().then(opened);
    const sub = Linking.addEventListener('url', (e) => opened(e.url));
    return () => sub.remove();
  }, [ready, add, ask, look]);

  const copy = async () => {
    const closed = JSON.parse(await Room.heard());
    setHeard(closed);
    const phone = `${Platform.constants.Brand} ${Platform.constants.Model}, Android ${Platform.constants.Release}`;
    await Clipboard.setStringAsync(report({ phone, status, lines, heard: closed, signals: signals.current }));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  const wipe = () => { clear(); Room.forgetHeard().then(check); };

  const trouble = Object.keys(TROUBLE).filter((k) => status[k] === false);
  const { open, link } = room;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.bg }}>
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: GUTTER, gap: 16, paddingBottom: 48 }}>
        <Txt v="screen">Room share test</Txt>
        {!allowed ? (
          <Card tone="blush" style={{ gap: 12 }}>
            <Txt>The phone did not allow everything the test needs. Allow it in the phone's settings.</Txt>
            <Button kind="neu" size="md" onPress={() => Linking.openSettings()}>Open settings</Button>
          </Card>
        ) : null}
        {trouble.length ? <Card tone="blush" style={{ gap: 6 }}>{trouble.map((k) => <Txt key={k}>{TROUBLE[k]}</Txt>)}</Card> : null}

        <Field label="Your first name" value={name} maxLength={20} onChangeText={(n) => { setName(n); writeJson('room-name', n); }} />
        <View style={{ gap: 8 }}>
          <Txt v="label">Where is this phone now?</Txt>
          <Row style={{ flexWrap: 'wrap', gap: 8 }}>{PLACES.map((p) => <Pill key={p} active={p === place} onPress={() => move(p)}>{p}</Pill>)}</Row>
        </View>
        <Card>
          <Row style={{ gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Txt v="label">Receive nearby</Txt>
              <Txt v="caption" c="muted">{!canReceiveClosed(Platform.Version) ? 'Needs Android 12 or newer.' : deaf ? 'Not listening. Turn Bluetooth on, then open this app again.' : 'Tells you when someone shares, also with the app closed.'}</Txt>
            </View>
            <Switch label="Receive nearby" on={receive} disabled={!canReceiveClosed(Platform.Version)} onChange={turnReceive} />
          </Row>
        </Card>

        <Segments label="Share or get" value={side} onChange={(s) => { stop(); setSide(s); }} options={[{ value: 'share', label: 'Share' }, { value: 'get', label: 'Get' }]} />

        {side === 'share' && !open ? (
          <>
            <Field label="Text to share" multiline value={text} onChangeText={setText} />
            <Button onPress={() => start('share')}>Open the room</Button>
          </>
        ) : null}
        {open ? (
          <Card style={{ gap: 8, alignItems: 'center' }}>
            <Txt v="label" c="muted">Code, new every 15 seconds</Txt>
            <Txt v="hero" accessibilityLabel={open.code.split('').join(' ')}>{open.code.slice(0, 3)} {open.code.slice(3)}</Txt>
            <Txt center>{room.people.length ? `Joined: ${room.people.join(', ')}` : 'Nobody has joined yet'}</Txt>
            <Button kind="neu" size="md" onPress={stop}>Close the room</Button>
          </Card>
        ) : null}

        {side === 'get' && !link ? (
          <>
            <Button onPress={() => start('get')}>Look for rooms</Button>
            {room.rooms.map((r) => (
              <Card key={`${r.id}-${r.endpoint}`}>
                <Row style={{ gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Txt v="card">{r.name || 'Someone'}</Txt>
                    <Txt v="caption" c="muted">{r.strength == null ? 'No Bluetooth signal heard yet' : now - r.at > 5000 ? `No signal for ${Math.round((now - r.at) / 1000)} seconds` : `Signal ${r.strength} dBm`}</Txt>
                  </View>
                  <Button size="md" disabled={!r.endpoint} onPress={() => room.accept(r, me)}>Accept</Button>
                </Row>
              </Card>
            ))}
          </>
        ) : null}
        {link ? (
          <Card style={{ gap: 12 }}>
            <Txt v="card">{link.name}</Txt>
            {LINKS[link.state] ? <Txt accessibilityLiveRegion="polite">{LINKS[link.state]}</Txt> : null}
            {link.state === 'code' || link.state === 'wrong' ? (
              <>
                <Field label={`Code on ${link.name}'s screen`} keyboardType="number-pad" value={code} onChangeText={(c) => setCode(cleanCode(c))} />
                <Button disabled={code.length < 6} onPress={() => { room.enter(code, me); setCode(''); }}>Join</Button>
              </>
            ) : null}
            {link.state === 'in' ? (
              <>
                <Txt selectable>{link.text}</Txt>
                <Row style={{ gap: 8, flexWrap: 'wrap' }}>{link.files.map((mb) => <Button key={mb} kind="soft" size="sm" disabled={link.busy} onPress={() => room.get(mb)}>{`Get ${mb} MB`}</Button>)}</Row>
              </>
            ) : null}
            <Button kind="neu" size="md" onPress={() => start('get')}>Back to rooms</Button>
          </Card>
        ) : null}
        {room.files.map((f) => (
          <Txt key={f.id} v="bodySm">{`${f.incoming ? 'Getting' : 'Sending'} ${f.size}${f.who ? ` to ${f.who}` : ''}: ${{ going: `${Math.floor((f.bytes / f.total) * 100)}%`, done: 'done', failed: 'stopped halfway' }[f.state]}`}</Txt>
        ))}

        <View style={{ gap: 8 }}>
          <Txt v="section">Results</Txt>
          <Txt v="caption" c="muted">{`Heard with "Receive nearby": ${Object.keys(heard).length} rooms`}</Txt>
          {lines.slice(-12).reverse().map((l, i) => <Txt key={`${l.at}-${i}`} v="caption">{`${clock(l.at)} [${l.place}] ${l.text}`}</Txt>)}
          <Button kind="sun" onPress={copy}>{copied ? 'Copied' : 'Copy results'}</Button>
          <Button kind="neu" size="md" onPress={wipe}>Clear results</Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function RoomTestApp() {
  const [loaded, failed] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold });
  const ready = loaded || failed;
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>{Room ? <Test /> : <SafeAreaView><Txt>This only works in the installed Android app.</Txt></SafeAreaView>}</ThemeProvider>
    </SafeAreaProvider>
  );
}

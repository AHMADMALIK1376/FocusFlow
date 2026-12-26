import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { summarizeSync } from '@web/features/lms/lmsLink';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { del, post } from '@/lib/api';
import { useAction, useAll } from '@/lib/data';
import { nearDay, ymd } from '@/lib/dates';
import { dropLink, importText, openSignIn, useLmsLink } from '@/lib/lms';
import { chooseSource, fromLms, lastReading } from '@/lib/lmsAttendance';
import { usePrefs } from '@/lib/prefs';
import { afterChange } from '@/lib/save';
import { isCurrent } from '@/lib/study';
import { Card, IconTile, Row, Segments } from '@/ui/bits';
import Button from '@/ui/Button';
import { Field, Select } from '@/ui/Field';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import { ConfirmDelete } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

const PENDING = 'Adding your courses and assignments. This can take a minute.';
const lastSync = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? `Last brought in ${nearDay(ymd(d)).replace(/^(Today|Yesterday)/, (w) => w.toLowerCase())}, ${fmt12(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`)}` : 'Nothing brought in yet';
};
const Said = ({ error, note }) => (error || note ? <Txt v="label" c={error ? 'focusInk' : 'successInk'} accessibilityLiveRegion="polite">{error || note}</Txt> : null);

// Who fills in attendance: the student, or the LMS (read on a page of this app where the student signs in, see lmsAttendance.js).
function AttendanceSource({ subjects }) {
  const { prefs, update } = usePrefs();
  const lms = fromLms(prefs);
  const [last, setLast] = useState(null);
  useFocusEffect(useCallback(() => { lastReading().then((x) => setLast(x.at || null)); }, []));
  const mine = useAction(async () => { await chooseSource('me', update); afterChange(); });
  const open = () => router.push('/settings/lms-attendance');
  return (
    <>
      <Section title="Attendance">
        <Card>
          <View style={{ gap: 14 }}>
            <Segments label="Who marks your attendance" value={lms ? 'lms' : 'me'} options={[{ value: 'me', label: 'I mark it' }, { value: 'lms', label: 'From the LMS' }]} onChange={(v) => { if (v === 'lms') open(); else if (lms) mine.run(); }} />
            <Txt v="bodySm">{lms ? `Your classes are marked as your teachers mark them. FocusFlow does not ask "Did you attend?". ${lastSync(last)}.` : 'You answer "Did you attend?" after each class. Choose From the LMS to have it filled in for you: where your teacher has marked a class, that replaces your own mark.'}</Txt>
            <Said error={mine.error} />
            {lms ? <Button kind="neu" size="md" icon="repeat" onPress={open}>Read it now</Button> : null}
          </View>
        </Card>
      </Section>
      {lms ? null : <BringAttendance subjects={subjects} />}
    </>
  );
}

// Without that, the student can copy the LMS's Attendance page and paste it here.
function BringAttendance({ subjects }) {
  const [subjectId, setSubjectId] = useState(null);
  const [text, setText] = useState('');
  const [found, setFound] = useState(null); // what the server read, before anything is saved
  const [note, setNote] = useState('');
  const change = (fn) => (x) => { fn(x); setFound(null); setNote(''); };
  const send = useAction(async (dryRun) => {
    if (!subjectId) throw new Error('Pick the subject first');
    if (!text.trim()) throw new Error('Paste the Attendance page first');
    const r = await post('/lms/attendance', { subjectId, text, dryRun });
    if (dryRun) { setFound(r); return; }
    setFound(null);
    setText('');
    setNote(`Saved: ${importText(r)}`);
    afterChange();
  });
  const useful = found && (found.added || found.changed);
  return (
    <Section title="Paste your attendance">
      <Card>
        <View style={{ gap: 14 }}>
          <Txt v="bodySm">You can also copy it yourself, one subject at a time: open the course on the LMS, open Attendance, touch and hold, Select all, Copy, then paste it here.</Txt>
          <Select label="Subject" placeholder="Pick a subject" value={subjectId} options={(subjects || []).filter(isCurrent).map((s) => ({ value: s.id, label: s.name }))} onChange={change(setSubjectId)} />
          <Field label="Attendance page" placeholder="Paste it here" value={text} onChangeText={change(setText)} multiline style={{ maxHeight: 220 }} />
          {found ? <Txt v="label">{`Found ${found.found} marked ${found.found === 1 ? 'class' : 'classes'}: ${importText(found)}`}</Txt> : null}
          <Said error={send.error} note={note} />
          <Button kind={useful ? 'soft' : 'neu'} size="md" busy={send.busy} onPress={() => send.run(!useful)}>{useful ? 'Save this attendance' : 'Check it'}</Button>
        </View>
      </Card>
    </Section>
  );
}

export default function Lms() {
  const toast = useToast();
  const d = useAll({ status: '/lms/status' }, {}, { subjects: '/subjects' });
  const link = useLmsLink();
  const { prefs, update } = usePrefs();
  const [note, setNote] = useState('');
  const [leaving, setLeaving] = useState(false);
  const s = d.status || {};
  const on = s.connected && !s.needsReconnect;

  const connect = useAction(async (text) => {
    dropLink();
    setNote('');
    const r = await post('/lms/connect', { text });
    setNote(r.syncing ? `Connected. ${PENDING}` : `Connected. ${summarizeSync(r.result)}`.trim());
    afterChange();
  });
  const sync = useAction(async () => {
    setNote('');
    const r = await post('/lms/sync', { manual: true });
    setNote(r.syncing ? PENDING : r.result?.skipped === 'recent' ? 'Brought in a moment ago. Try again in a little while.' : summarizeSync(r.result) || 'Done.');
    afterChange();
  });
  const disconnect = useAction(async () => { if (fromLms(prefs)) await chooseSource('me', update); await del('/lms'); setLeaving(false); setNote(''); afterChange(); toast('LMS disconnected'); });
  const open = useAction(() => openSignIn(s.site).then(() => true));

  // Back from the university's page with the key.
  const { run } = connect;
  useEffect(() => { if (link) run(link); }, [link, run]);
  // Still working on the server: look again every few seconds.
  const reload = useRef(null);
  useEffect(() => { reload.current = d.reload; });
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !s.syncing) afterChange(); // finished: show the new subjects and assignments
    was.current = Boolean(s.syncing);
    if (!s.syncing) return undefined;
    const timer = setInterval(() => reload.current(), 5000);
    return () => clearInterval(timer);
  }, [s.syncing]);

  return (
    <>
      <Screen logo data={d} loadingTiles={0} head={<BackHeader title="University LMS" />}>
        {() => (!s.available ? (
          <Card><Txt v="card">Not ready yet</Txt><Txt v="bodySm" style={{ marginTop: 6 }}>Connecting to a university LMS is not switched on for FocusFlow yet. Until then you can scan a screenshot or add things yourself.</Txt></Card>
        ) : (
          <>
            <Card tone={on ? 'sage' : 'blush'} pad={20}>
              <View style={{ gap: 14 }}>
                <Row style={{ gap: 12 }}>
                  <IconTile name={on ? 'circle-check' : 'school'} fill="surface" c="ink" flat radius={12} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt v="card" style={{ fontSize: 18 }}>{on ? 'Connected' : s.needsReconnect ? 'Sign in again' : 'Not connected'}</Txt>
                    <Txt v="bodySm">{on ? (s.syncing ? PENDING : lastSync(s.lastSynced)) : s.needsReconnect ? 'Your LMS no longer accepts the old sign-in' : 'Bring in your courses, class times and assignments'}</Txt>
                  </View>
                </Row>
                {on && s.lastError ? <Txt v="bodySm">{s.lastError}</Txt> : null}
                <Said error={connect.error || sync.error || open.error} note={note} />
                {on ? <Button kind="neu" size="md" icon="repeat" onPress={() => sync.run()} busy={sync.busy || Boolean(s.syncing)}>Bring in what is new</Button>
                  : <Button icon="log-in" onPress={() => open.run()} busy={connect.busy || open.busy}>Sign in with the LMS</Button>}
              </View>
            </Card>
            <Txt v="bodySm" c="muted" style={{ paddingHorizontal: 4 }}>You sign in on your university&apos;s own page. FocusFlow never sees your password, only reads, and changes nothing on the LMS.</Txt>
            {on ? <AttendanceSource subjects={d.subjects} /> : null}
            {s.connected ? <Button kind="ghost" size="md" ink="danger" onPress={() => setLeaving(true)}>Disconnect</Button> : null}
          </>
        ))}
      </Screen>
      <ConfirmDelete open={leaving} onClose={() => setLeaving(false)} title="Disconnect the LMS?" text="Your subjects and assignments stay. Marks and files from the LMS go away." confirm="Disconnect" onConfirm={() => disconnect.run()} busy={disconnect.busy} error={disconnect.error} />
    </>
  );
}

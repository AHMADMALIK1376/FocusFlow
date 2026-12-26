import React, { useCallback, useEffect, useState } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useAction, useAll } from '@/lib/data';
import { clockText, finishFocus, isOver, leftOf, MAX_MINUTES, pauseFocus, resumeFocus, sendFocus, startFocus, useFocusRun } from '@/lib/focusRun';
import { toNumber } from '@/lib/forms';
import { CALENDAR, classesOnDate, colourOf, isCurrent, studyStreak, withState } from '@/lib/study';
import { minutesNow } from '@/lib/dates';
import { FONT } from '@/theme/tokens';
import { Badge, Dot, Flo, Pill, Row } from '@/ui/bits';
import Button, { IconButton } from '@/ui/Button';
import { Field, Select } from '@/ui/Field';
import Ring from '@/ui/Ring';
import Screen, { goBack } from '@/ui/Screen';
import { AskSheet, Dialog } from '@/ui/Sheet';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

const LENGTHS = [25, 45, 60];
const OTHER = 'Something else';
const MARKS = ['0', '15', '30', '45'];

const Dial = ({ value, time, label }) => (
  <View style={{ alignItems: 'center' }}>
    <Ring size={280} value={value} marks={MARKS} label={label}>
      <Txt style={{ fontFamily: FONT.display, fontSize: time.length > 5 ? 34 : 44, lineHeight: 52 }} maxFontSizeMultiplier={1}>{time}</Txt>
    </Ring>
  </View>
);

function Setup({ subjects, calendar }) {
  const params = useLocalSearchParams();
  const current = (subjects || []).filter(isCurrent);
  const [minutes, setMinutes] = useState(Number(params.minutes) || 25);
  const [task, setTask] = useState(params.task || '');
  const [custom, setCustom] = useState(null); // what is typed while the question is open
  const now = new Date();
  const onNow = withState(classesOnDate(current, now, calendar), minutesNow(now)).find((c) => c.state === 'now');
  const chosen = task || onNow?.subject?.name || current[0]?.name || OTHER;
  const typed = toNumber(custom);
  const fine = Number.isInteger(typed) && typed >= 1 && typed <= MAX_MINUTES;
  const names = [...new Set([...current.map((s) => s.name), ...(task ? [task] : []), OTHER])];

  return (
    <>
      <View style={{ alignItems: 'center' }}><Flo pose="focus" size={72} /></View>
      <Dial value={100} time={clockText(minutes * 60)} label={`${minutes} minutes`} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
        {LENGTHS.map((m) => <Pill key={m} active={minutes === m} onPress={() => setMinutes(m)}>{`${m} min`}</Pill>)}
        <Pill active={!LENGTHS.includes(minutes)} label="Choose another length" onPress={() => setCustom(String(minutes))}>{LENGTHS.includes(minutes) ? 'Custom' : `${minutes} min`}</Pill>
      </View>
      <Select label="What are you studying?" value={chosen} options={names} onChange={setTask} />
      <Button icon="play" onPress={() => startFocus(chosen, minutes)}>Start</Button>
      <Dialog open={custom !== null} onClose={() => setCustom(null)} title="How long?">
        <Field label="Minutes" value={custom ?? ''} onChangeText={setCustom} keyboardType="number-pad" autoFocus selectTextOnFocus maxLength={3} error={custom && !fine ? `Type a number from 1 to ${MAX_MINUTES}` : ''} />
        <Row style={{ gap: 12, marginTop: 4 }}>
          <Button kind="neu" style={{ flex: 1 }} onPress={() => setCustom(null)}>Cancel</Button>
          <Button style={{ flex: 1 }} disabled={!fine} onPress={() => { setMinutes(typed); setCustom(null); }}>Set</Button>
        </Row>
      </Dialog>
    </>
  );
}

function Running({ run, subjects, onDone }) {
  // The screen stays on while the timer is showing.
  useEffect(() => {
    const on = activateKeepAwakeAsync('focus').catch(() => {});
    return () => { on.then(() => deactivateKeepAwake('focus')).catch(() => {}); };
  }, []);
  const [now, setNow] = useState(() => Date.now());
  const [asking, setAsking] = useState(false);
  const left = leftOf(run, now);
  useEffect(() => {
    if (!run.endAt) return undefined;
    const tick = () => { const at = Date.now(); if (isOver(run, at)) onDone(finishFocus()); else setNow(at); };
    const t = setInterval(tick, 500);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') tick(); });
    return () => { clearInterval(t); sub.remove(); };
  }, [run, onDone]);
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setAsking(true); return true; });
    return () => sub.remove();
  }, []));
  const resume = () => { resumeFocus(); setNow(Date.now()); };
  return (
    <>
      <View style={{ flex: 1, justifyContent: 'center', gap: 24 }}>
        <View style={{ alignItems: 'center', gap: 20 }}>
          <Flo pose="focus" size={72} />
          <Row style={{ gap: 8, justifyContent: 'center', paddingHorizontal: 16 }}>
            <Dot color={colourOf(run.task, subjects)} />
            <Txt v="section" style={{ flexShrink: 1 }}>{run.task}</Txt>
          </Row>
        </View>
        <Dial value={(left / run.total) * 100} time={clockText(left)} label={`${Math.ceil(left / 60)} minutes left`} />
      </View>
      <View style={{ gap: 12, alignItems: 'center' }}>
        <Button style={{ alignSelf: 'stretch' }} icon={run.endAt ? 'pause' : 'play'} onPress={run.endAt ? pauseFocus : resume}>{run.endAt ? 'Pause' : 'Carry on'}</Button>
        <Button kind="neu" size="sm" onPress={() => setAsking(true)}>End</Button>
      </View>
      <AskSheet open={asking} onClose={() => setAsking(false)} title="End this session?" text="The time so far is saved. Your data stays safe in your account." stay="Keep going" leave="End session"
        onLeave={() => { setAsking(false); onDone(finishFocus()); }} />
    </>
  );
}

const lengthText = (seconds) => {
  const m = Math.round(seconds / 60);
  return m < 1 ? 'Less than a minute' : `${m} minute${m === 1 ? '' : 's'}`;
};

function Finished({ session, sessions, waiting, onAgain }) {
  const send = useAction(sendFocus);
  const { run } = send;
  useEffect(() => { run(); }, [run]);
  const list = (sessions || []).some((s) => new Date(s.startTime).getTime() === new Date(session.startTime).getTime()) ? sessions : [...(sessions || []), session];
  const streak = studyStreak(list, new Date()).current;
  const failed = waiting && !send.busy && send.error;
  return (
    <>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <Flo pose="happy" size={120} />
        <Txt v="screen" center style={{ marginTop: 8 }} accessibilityRole="header" accessibilityLiveRegion="polite">{waiting ? (failed ? 'Session finished' : 'Saving your session') : 'Session saved'}</Txt>
        <Txt center>{`${lengthText(session.actualDoneSeconds)} on ${session.activityName}`}</Txt>
        {streak ? <Badge tone="sun" icon="repeat" style={{ alignSelf: 'center' }}>{`${streak} day streak`}</Badge> : null}
        {failed ? <Txt v="bodySm" center>Kept on this phone. It will be saved to your account when you are back online.</Txt> : null}
      </View>
      <View style={{ gap: 12 }}>
        {failed ? <Button kind="soft" busy={send.busy} onPress={run}>Try again</Button> : null}
        <Button icon="check" onPress={() => goBack()}>Done</Button>
        <Button kind="neu" icon="rotate-ccw" onPress={onAgain}>Start another</Button>
      </View>
    </>
  );
}

export default function Focus() {
  const { ready, run, waiting } = useFocusRun();
  const [finished, setFinished] = useState(null);
  const d = useAll({ subjects: '/subjects' }, CALENDAR, { sessions: finished ? '/focus/sessions' : null });
  const onDone = useCallback((s) => setFinished(s), []);
  if (!ready) return <Screen onRefresh={null} />;
  const setup = !run && !finished;
  return (
    <Screen onRefresh={null} head={<TopBar />}>
      {setup ? (
        <Row style={{ justifyContent: 'space-between', marginBottom: -8 }}>
          <IconButton icon="x" label="Close" onPress={() => goBack()} />
          <IconButton icon="clock" label="Focus history" onPress={() => router.push('/focus-history')} />
        </Row>
      ) : null}
      {run ? <Running run={run} subjects={d.subjects} onDone={onDone} />
        : finished ? <Finished session={finished} sessions={d.sessions} waiting={waiting.length > 0} onAgain={() => setFinished(null)} />
          : <Setup subjects={d.subjects} calendar={d} />}
    </Screen>
  );
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { focusStats } from '@web/features/focus/focusStats';
import FocusDial from '@/features/focus/FocusDial';
import { FocusNumbers, GoalPill, Roadmap, WeekCard } from '@/features/focus/FocusCards';
import PurposeField from '@/features/focus/PurposeField';
import { useAction, useAll, useNow } from '@/lib/data';
import { finishFocus, isOver, leftOf, MAX_MINUTES, pauseFocus, resumeFocus, sendFocus, startFocus, useFocusRun } from '@/lib/focusRun';
import { usePrefs } from '@/lib/prefs';
import { isCurrent, studyStreak } from '@/lib/study';
import { mix } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge, Flo } from '@/ui/bits';
import Button from '@/ui/Button';
import Folder from '@/ui/Folder';
import PageHead from '@/ui/PageHead';
import Screen, { goBack } from '@/ui/Screen';
import { AskSheet } from '@/ui/Sheet';
import Txt from '@/ui/Txt';

const USUAL = 25 * 60;

// The folder with the clock. Before a run it is set here; the run itself lives on the phone (lib/focusRun).
// again: a session to run once more, { task, seconds }.
function Timer({ run, again, subjects, prefs, update, onDone }) {
  const t = useTheme();
  const [task, setTask] = useState(again?.task || '');
  const [length, setLength] = useState(again?.seconds || USUAL);
  const [hint, setHint] = useState('');
  const [asking, setAsking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const counting = Boolean(run?.endAt);
  useEffect(() => {
    if (!counting) return undefined;
    // The screen stays on while the clock counts and is showing.
    const on = activateKeepAwakeAsync('focus').catch(() => {});
    const tick = () => { const at = Date.now(); if (isOver(run, at)) onDone(finishFocus()); else setNow(at); };
    const timer = setInterval(tick, 500);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') tick(); });
    return () => { clearInterval(timer); sub.remove(); on.then(() => deactivateKeepAwake('focus')).catch(() => {}); };
  }, [counting, run, onDone]);

  const state = counting ? 'Running' : run ? 'Paused' : 'Ready';
  const play = () => {
    if (counting) { pauseFocus(); return; }
    setNow(Date.now());
    if (run) { resumeFocus(); return; }
    if (!task.trim()) { setHint('Name what you are focusing on first.'); return; }
    if (!length) { setHint('Set a time first.'); return; }
    startFocus(task.trim(), length / 60);
  };
  return (
    <Folder tone="coral" big icon="hourglass" label="Focus session" badge={state} chip style={{ gap: 16, paddingTop: 16, backgroundColor: mix(t.c.brand, t.c.surface, 0.05) }}>
      <View><PurposeField value={run ? run.task : task} onChange={(v) => { setTask(v); setHint(''); }} subjects={subjects} prefs={prefs} update={update} disabled={Boolean(run)} error={run ? '' : hint} /></View>
      <FocusDial seconds={run ? Math.min(leftOf(run, now), run.total) : length} state={state} onChange={(s) => { setLength(s); setHint(''); }} onPlay={play}
        onReset={() => { if (run) setAsking(true); else { setLength(USUAL); setHint(''); } }} />
      {!run && length === MAX_MINUTES * 60 ? <Txt v="caption" c="muted" center>Four hours is the longest session.</Txt> : null}
      <AskSheet open={asking && Boolean(run)} onClose={() => setAsking(false)} title="End this session?" text="The time so far is saved to your account." stay="Keep going" leave="End session"
        onLeave={() => { setAsking(false); onDone(finishFocus()); }} />
    </Folder>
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
  const params = useLocalSearchParams();
  const now = useNow();
  const page = useRef(null);
  const [finished, setFinished] = useState(null);
  const [again, setAgain] = useState(null);
  const d = useAll({ sessions: '/focus/sessions', subjects: '/subjects' });
  const { prefs, update } = usePrefs();
  const onDone = useCallback((s) => setFinished(s), []);
  if (finished && !run) return <Screen onRefresh={null}><Finished session={finished} sessions={d.sessions} waiting={waiting.length > 0} onAgain={() => setFinished(null)} /></Screen>;
  const asked = params.task ? { task: params.task, seconds: (Number(params.minutes) || 25) * 60 } : null; // "Repeat" on the history page
  const repeat = again || asked;
  const sessions = d.sessions || [];
  return (
    <Screen ref={page} tab="progress" data={ready ? d : { ...d, loading: true }} loadingTiles={0}
      head={<PageHead title="Deep" accent="Flow" sub="One task, one clock. Every session you finish builds your roadmap." pose="focus" action={<GoalPill seconds={focusStats(sessions, now).todaySeconds} prefs={prefs} update={update} />} />}>
      <Timer key={repeat ? `${repeat.task}${repeat.seconds}${again?.at || ''}` : 'new'} run={run} again={repeat} subjects={(d.subjects || []).filter(isCurrent)} prefs={prefs} update={update} onDone={onDone} />
      <FocusNumbers sessions={sessions} now={now} />
      <WeekCard sessions={sessions} goalMinutes={prefs.focusGoalMinutes} now={now} />
      <Roadmap sessions={sessions} now={now} onAgain={run ? null : (s) => { setAgain({ task: s.activityName, seconds: Math.min(MAX_MINUTES * 60, Number(s.durationSetSeconds) || USUAL), at: Date.now() }); page.current?.scrollTo({ y: 0, animated: true }); }} />
    </Screen>
  );
}

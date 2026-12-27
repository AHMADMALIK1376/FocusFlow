import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { durationShort, focusStats, GOAL_CHOICES, isCompleted, lastSevenDays, sessionProgress } from '@web/features/focus/focusStats';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { del } from '@/lib/api';
import { patchData, refresh, useAction } from '@/lib/data';
import { latestDays } from '@/lib/focusPage';
import { alpha, mix } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, Dashes, Row } from '@/ui/bits';
import Button, { RoundButton } from '@/ui/Button';
import EditWindow, { WindowChips } from '@/ui/EditWindow';
import Folder, { FTxt } from '@/ui/Folder';
import { ActionLink } from '@/ui/HeadActions';
import Icon from '@/ui/Icon';
import { Grid2 } from '@/ui/Screen';
import { ConfirmDelete } from '@/ui/Sheet';
import Txt from '@/ui/Txt';

const goalText = (minutes) => durationShort(minutes * 60);
const many = (n) => `${n} session${n === 1 ? '' : 's'}`;

export function GoalPill({ seconds, prefs, update }) {
  const goal = prefs.focusGoalMinutes;
  const [picked, setPicked] = useState(null); // minutes, while the window is open
  const save = useAction(async () => { await update((p) => ({ ...p, focusGoalMinutes: picked })); setPicked(null); });
  return (
    <>
      <ActionLink icon="zap" label={`${durationShort(seconds)} of ${goalText(goal)}`} name={`Daily goal, ${durationShort(seconds)} of ${goalText(goal)}`} onPress={() => setPicked(goal)} />
      <EditWindow open={picked !== null} onClose={() => setPicked(null)} save={save} saveLabel="Save goal" tone="coral" icon="zap" title="Daily goal" sub="How long you want to focus each day">
        <WindowChips value={goalText(picked || goal)} options={GOAL_CHOICES.map(goalText)} onChange={(text) => setPicked(GOAL_CHOICES.find((m) => goalText(m) === text))} />
      </EditWindow>
    </>
  );
}

function Stat({ tone, icon, label, value, sub }) {
  return (
    <Folder tone={tone} icon={icon} label={label}>
      <FTxt v="big" style={{ color: useTheme().folder[tone].accent }}>{value}</FTxt>
      <FTxt style={{ fontFamily: FONT.bold }}>{sub}</FTxt>
    </Folder>
  );
}

export function FocusNumbers({ sessions, now }) {
  const s = focusStats(sessions, now);
  return (
    <View style={{ gap: 12 }}>
      <Grid2>
        <Stat tone="coral" icon="timer" label="Today" value={durationShort(s.todaySeconds)} sub={many(s.todayCount)} />
        <Stat tone="info" icon="calendar-days" label="This week" value={durationShort(s.weekSeconds)} sub={many(s.weekCount)} />
      </Grid2>
      <Grid2>
        <Stat tone="sun" icon="flame" label="Streak" value={`${s.streak} day${s.streak === 1 ? '' : 's'}`} sub={s.streak ? 'Focused every day' : 'Start one today'} />
        <Stat tone="sage" icon="circle-check" label="Finished" value={s.finishedPct === null ? '–' : `${s.finishedPct}%`} sub={s.total ? `${s.completed} of ${s.total} completed` : 'No sessions yet'} />
      </Grid2>
    </View>
  );
}

const BAR = 110; // the highest bar
const FOOT = 24;
export function WeekCard({ sessions, goalMinutes, now }) {
  const t = useTheme();
  const days = lastSevenDays(sessions, now);
  const goal = goalMinutes * 60;
  const max = Math.max(goal * 1.25, ...days.map((d) => d.seconds));
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
        <Txt v="card" accessibilityRole="header">Last 7 days</Txt>
        <Row style={{ gap: 6 }}><Dashes c={alpha(t.c.brand, 0.6)} style={{ flex: undefined, width: 20 }} /><Txt v="micro" c="muted" style={{ fontFamily: FONT.bold }}>{`${goalText(goalMinutes)} daily goal`}</Txt></Row>
      </Row>
      <View>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: FOOT + (goal / max) * BAR }}><Dashes c={alpha(t.c.brand, 0.5)} style={{ flex: undefined }} /></View>
        <Row style={{ gap: 5, alignItems: 'flex-end', minHeight: BAR + FOOT + 34 }}>
          {days.map((d) => (
            <View key={d.key} style={{ flex: 1, minWidth: 0, alignItems: 'center' }} accessible accessibilityLabel={`${d.label}: ${durationShort(d.seconds)}`}>
              <Txt v="micro" center c={d.isToday ? 'brandInk' : 'muted'} maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.bold, fontSize: 10, lineHeight: 13, marginBottom: 4 }}>{d.seconds ? durationShort(d.seconds).replace(' h ', ' h\n') : '–'}</Txt>
              <View style={{ width: '100%', maxWidth: 34, height: d.seconds ? Math.max(6, (d.seconds / max) * BAR) : 4, borderTopLeftRadius: 10, borderTopRightRadius: 10, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, backgroundColor: d.isToday ? t.c.brand : d.seconds ? alpha(t.c.brand, 0.45) : t.c.surface2 }} />
              <View style={{ height: FOOT, justifyContent: 'flex-end' }}><Txt v="micro" center c={d.isToday ? 'ink' : 'muted'} maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.display, fontSize: 11 }}>{d.label}</Txt></View>
            </View>
          ))}
        </Row>
      </View>
    </Card>
  );
}

const SHOWN = 8;
const clock = (iso) => { const d = new Date(iso); return iso && !Number.isNaN(d.getTime()) ? fmt12(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`) : null; };

function Session({ s, last, onAgain, onDelete }) {
  const t = useTheme();
  const done = isCompleted(s.status);
  const [base, ink] = done ? ['success', 'successInk'] : ['focus', 'focusInk'];
  const goal = durationShort(s.durationSetSeconds);
  return (
    <Row style={{ gap: 10, alignItems: 'stretch' }}>
      <View style={{ width: 12, alignItems: 'center', paddingTop: 16 }}>
        <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: t.c[base], backgroundColor: t.c.surface }} />
        {last ? null : <View style={{ width: 2, flex: 1, marginTop: 4, backgroundColor: alpha(t.c.ink, 0.08) }} />}
      </View>
      <View style={{ flex: 1, minWidth: 0, marginBottom: 10, borderRadius: 18, paddingHorizontal: 13, paddingVertical: 10, gap: 5, backgroundColor: t.c.surface2 }}>
        <Row style={{ gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Row style={{ gap: 4 }}><Icon name="clock" size={12} c="brandInk" /><Txt v="micro" c="brandInk" style={{ flexShrink: 1, fontFamily: FONT.bold }}>{[clock(s.startTime), clock(s.endTime)].filter(Boolean).join(' – ')}</Txt></Row>
            <Txt v="label" style={{ fontFamily: FONT.display, fontSize: 15 }}>{s.activityName || 'Unnamed session'}</Txt>
          </View>
          <RoundButton icon="rotate-ccw" size={34} disabled={!onAgain} c="muted" label={`Run ${s.activityName} again`} onPress={() => onAgain(s)} />
          <RoundButton icon="trash-2" size={34} c="focusInk" label={`Delete ${s.activityName}`} onPress={() => onDelete(s)} />
        </Row>
        <View style={{ height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: alpha(t.c.ink, 0.08) }}><View style={{ width: `${sessionProgress(s)}%`, height: 6, borderRadius: 3, backgroundColor: t.c[base] }} /></View>
        <Row style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <View style={{ paddingHorizontal: 8, paddingVertical: 1, borderRadius: 99, backgroundColor: mix(t.c[base], t.c.surface2, 0.14) }}><Txt v="micro" c={ink} style={{ fontFamily: FONT.bold }}>{done ? 'Completed' : 'Stopped early'}</Txt></View>
          <Txt v="micro" c="muted" style={{ fontFamily: FONT.bold }}>{done ? `${goal} of ${goal}` : `${goal} goal · ${durationShort(s.actualDoneSeconds)}`}</Txt>
        </Row>
      </View>
    </Row>
  );
}

export function Roadmap({ sessions, now, onAgain }) {
  const [gone, setGone] = useState(null); // the session to delete
  const remove = useAction(async () => {
    await del(`/focus/sessions/${gone.id}`);
    patchData('/focus/sessions', (list) => list.filter((s) => s.id !== gone.id));
    setGone(null);
    refresh();
  });
  return (
    <Card>
      <Txt v="card" accessibilityRole="header" style={{ marginBottom: 8 }}>Focus roadmap</Txt>
      {sessions.length ? latestDays(sessions, SHOWN, now).map((g) => (
        <View key={g.key}>
          <Txt v="micro" c="muted" style={{ fontFamily: FONT.display, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 6 }}>{g.label}</Txt>
          {g.items.map((s, i) => <Session key={s.id} s={s} last={i === g.items.length - 1} onAgain={onAgain} onDelete={setGone} />)}
        </View>
      )) : <Txt v="bodySm" c="muted" center style={{ paddingVertical: 28 }}>No focus sessions yet. Start one to build your roadmap.</Txt>}
      {sessions.length ? <Button kind="quiet" size="sm" icon="clock" onPress={() => router.push('/focus-history')}>All sessions</Button> : null}
      <ConfirmDelete open={Boolean(gone)} onClose={() => setGone(null)} title="Delete this session?" text={gone ? `${durationShort(gone.actualDoneSeconds)} on ${gone.activityName} will no longer count.` : ''} onConfirm={remove.run} busy={remove.busy} error={remove.error} />
    </Card>
  );
}

import React, { useState } from 'react';
import { View } from 'react-native';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { del, post } from '@/lib/api';
import { useAction, useAll, useNow } from '@/lib/data';
import { DAYS, ymd } from '@/lib/dates';
import { dayOffProblem, dayOffText, holidaysText, kindOf, KINDS, moveProblem, moveText, slotOptions } from '@/lib/daysOff';
import { afterChange } from '@/lib/save';
import { CALENDAR } from '@/lib/study';
import { Badge, Card, EmptyState, Lines, ListRow, Pill, Row, Segments } from '@/ui/bits';
import Button, { IconButton } from '@/ui/Button';
import { DateField, Field, Select, TimeField } from '@/ui/Field';
import Screen, { BackHeader, Grid2 } from '@/ui/Screen';
import { ConfirmDelete, Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

const VIEWS = [{ value: 'off', label: 'Days off' }, { value: 'moved', label: 'Moved classes' }];
const Problem = ({ children }) => (children ? <Txt v="label" c="focusInk" accessibilityLiveRegion="polite">{children}</Txt> : null);

function DayOffSheet({ today, onClose }) {
  const toast = useToast();
  const [v, setV] = useState({ kind: 'holiday', startDate: today, endDate: today, label: '', followsWeekday: 'Monday' });
  const set = (patch) => setV((x) => ({ ...x, ...patch }));
  const swap = v.kind === 'substitute_day';
  const save = useAction(async () => {
    const problem = dayOffProblem(v);
    if (problem) throw new Error(problem);
    await post('/calendar-overrides', { kind: v.kind, startDate: v.startDate, endDate: swap ? v.startDate : v.endDate || v.startDate, label: v.label.trim(), ...(swap ? { followsWeekday: v.followsWeekday } : {}) });
    onClose();
    afterChange();
    toast('Saved. Your reminders follow it');
  });
  const setStart = (startDate) => set({ startDate, endDate: v.endDate < startDate ? startDate : v.endDate });
  return (
    <Sheet open onClose={onClose} title="Add days off">
      <View style={{ gap: 16 }}>
        <Row style={{ flexWrap: 'wrap', gap: 8 }}>{KINDS.map((k) => <Pill key={k.value} active={k.value === v.kind} onPress={() => set({ kind: k.value })}>{k.label}</Pill>)}</Row>
        {swap ? (
          <>
            <DateField label="Date" value={v.startDate} onChange={setStart} />
            <Select label="Runs which day" value={v.followsWeekday} options={DAYS.map((d) => ({ value: d, label: `${d}'s classes` }))} onChange={(followsWeekday) => set({ followsWeekday })} />
          </>
        ) : (
          <Grid2><DateField label="First day" value={v.startDate} onChange={setStart} /><DateField label="Last day" value={v.endDate} onChange={(endDate) => set({ endDate })} /></Grid2>
        )}
        <Field grow label="Name" placeholder={v.kind === 'exam_period' ? 'e.g. Midterms' : 'e.g. Iqbal Day'} value={v.label} onChangeText={(label) => set({ label })} maxLength={100} />
        <Problem>{save.error}</Problem>
        <Button onPress={() => save.run()} busy={save.busy}>Save</Button>
      </View>
    </Sheet>
  );
}

function MoveSheet({ today, slots, onClose, onClash }) {
  const toast = useToast();
  const [v, setV] = useState({ scheduleId: null, off: false, fromDate: today, toDate: '', startTime: '', endTime: '', note: '' });
  const set = (patch) => setV((x) => ({ ...x, ...patch }));
  const save = useAction(async () => {
    const problem = moveProblem(v);
    if (problem) throw new Error(problem);
    const { scheduleId, fromDate, toDate, startTime, endTime } = v;
    const res = await post('/class-moves', { scheduleId, fromDate, note: v.note.trim(), ...(v.off ? {} : { toDate, ...(startTime ? { startTime } : {}), ...(endTime ? { endTime } : {}) }) });
    onClose();
    onClash(res.clashes || []);
    afterChange();
    toast(v.off ? 'Class called off for that day' : 'Class moved');
  });
  return (
    <Sheet open onClose={onClose} title="Move a class">
      <View style={{ gap: 16 }}>
        <Select label="Which class" placeholder="Pick a class" value={v.scheduleId} options={slots} onChange={(scheduleId) => set({ scheduleId })} />
        <Segments label="What happened" value={v.off ? 'off' : 'moved'} options={[{ value: 'moved', label: 'Another day' }, { value: 'off', label: 'Called off' }]} onChange={(x) => set({ off: x === 'off' })} />
        <DateField label="It was on" value={v.fromDate} onChange={(fromDate) => set({ fromDate })} />
        {v.off ? null : (
          <>
            <DateField label="Now on" value={v.toDate} onChange={(toDate) => set({ toDate })} />
            <Grid2><TimeField label="New start" placeholder="Same" value={v.startTime} onChange={(startTime) => set({ startTime })} clearable /><TimeField label="New end" placeholder="Same" value={v.endTime} onChange={(endTime) => set({ endTime })} clearable /></Grid2>
          </>
        )}
        <Field label="Note" placeholder="Anything to remember" value={v.note} onChangeText={(note) => set({ note })} maxLength={200} />
        <Problem>{save.error}</Problem>
        <Button onPress={() => save.run()} busy={save.busy}>Save</Button>
      </View>
    </Sheet>
  );
}

export default function DaysOff() {
  const now = useNow();
  const toast = useToast();
  const d = useAll({ overrides: CALENDAR.overrides, moves: CALENDAR.moves, subjects: '/subjects' });
  const [view, setView] = useState('off');
  const [adding, setAdding] = useState(false);
  const [gone, setGone] = useState(null); // { path, title, text } waiting for "are you sure"
  const [clashes, setClashes] = useState([]);
  const [note, setNote] = useState('');
  const slots = slotOptions(d.subjects);
  const today = ymd(now);
  const off = view === 'off';
  const remove = useAction(async () => { await del(gone.path); setGone(null); setClashes([]); afterChange(); toast('Removed'); });
  const holidays = useAction(async () => { setNote(holidaysText(await post('/calendar-overrides/import-holidays', { year: now.getFullYear() }))); afterChange(); });
  const overrides = d.overrides || [];
  const moves = d.moves || [];
  const canAdd = off || slots.length > 0;

  return (
    <>
      <Screen tab="progress" data={d} head={(
        <View style={{ gap: 20 }}>
          <TopBar />
          <BackHeader title="Days off" right={canAdd ? <IconButton icon="plus" label={off ? 'Add days off' : 'Move a class'} onPress={() => setAdding(true)} /> : null} />
          <Segments label="Days off or moved classes" value={view} options={VIEWS} onChange={setView} />
        </View>
      )}>
        {off ? (
          <>
            {overrides.length ? (
              <Card pad={4}>
                <Lines>
                  {overrides.map((o) => { const k = kindOf(o.kind); return <ListRow key={o.id} title={o.label || k.label} sub={dayOffText(o)} right={<Badge tone={k.tone}>{k.label}</Badge>} onPress={() => setGone({ path: `/calendar-overrides/${o.id}`, title: `Remove ${o.label || k.label}?`, text: 'Classes and reminders go back to normal on those days.' })} />; })}
                </Lines>
              </Card>
            ) : <EmptyState pose="calendar" title="No days off marked" text="Add a holiday, your paper dates, or a weekend that runs another day's classes. Reminders follow it" />}
            {note ? <Txt v="label" center accessibilityLiveRegion="polite">{note}</Txt> : null}
            <Problem>{holidays.error}</Problem>
            <Button kind="neu" size="md" icon="calendar-days" onPress={() => holidays.run()} busy={holidays.busy}>Add public holidays</Button>
            <Txt v="caption" c="muted" center>Official holidays only. Papers and university breaks are added by hand</Txt>
          </>
        ) : (
          <>
            {clashes.length ? (
              <Card tone="blush"><Txt v="label">Saved, but two classes are now at the same time</Txt>{clashes.map((c, i) => <Txt key={i} v="bodySm">{`${c.a} (${fmt12(c.aAt)}) and ${c.b} (${fmt12(c.bAt)})`}</Txt>)}</Card>
            ) : null}
            {moves.length ? (
              <Card pad={4}>
                <Lines>
                  {moves.map((m) => <ListRow key={m.id} title={m.subjectName || 'Class'} sub={[moveText(m), m.note].filter(Boolean).join(' · ')} right={<Badge tone={m.toDate ? 'warn' : 'muted'}>{m.toDate ? 'Moved' : 'Called off'}</Badge>} onPress={() => setGone({ path: `/class-moves/${m.id}`, title: 'Put this class back?', text: `${m.subjectName || 'The class'} goes back to its normal time.`, confirm: 'Put back' })} />)}
                </Lines>
              </Card>
            ) : <EmptyState pose="timetable" title={slots.length ? 'Nothing moved' : 'No timetable yet'} text={slots.length ? 'When a teacher takes a class on another day, add it here and your reminders follow it' : 'Add class times to a subject first'} />}
          </>
        )}
      </Screen>
      {adding ? (off ? <DayOffSheet today={today} onClose={() => setAdding(false)} /> : <MoveSheet today={today} slots={slots} onClose={() => setAdding(false)} onClash={setClashes} />) : null}
      <ConfirmDelete open={Boolean(gone)} onClose={() => setGone(null)} title={gone?.title} text={gone?.text} confirm={gone?.confirm || 'Remove'} onConfirm={() => remove.run()} busy={remove.busy} error={remove.error} />
    </>
  );
}

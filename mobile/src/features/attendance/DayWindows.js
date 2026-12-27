import React, { useState } from 'react';
import { post } from '@/lib/api';
import { useAction } from '@/lib/data';
import { DAYS } from '@/lib/dates';
import { dayOffProblem, kindOf, KINDS, moveProblem } from '@/lib/daysOff';
import { afterChange } from '@/lib/save';
import EditWindow, { WindowChips, WindowSwitch } from '@/ui/EditWindow';
import { DateField, Field, Select, TimeField } from '@/ui/Field';
import { Grid2 } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';

export function DayOffWindow({ today, onClose }) {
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
    <EditWindow onClose={onClose} over="New days off" title="Add days off" icon="plus" tone="sun" save={save} saveLabel="Save">
        <WindowChips value={kindOf(v.kind).label} options={KINDS.map((k) => k.label)} onChange={(label) => set({ kind: KINDS.find((k) => k.label === label).value })} />
        {swap ? (
          <>
            <DateField label="Date" value={v.startDate} onChange={setStart} />
            <Select label="Runs which day" value={v.followsWeekday} options={DAYS.map((d) => ({ value: d, label: `${d}'s classes` }))} onChange={(followsWeekday) => set({ followsWeekday })} />
          </>
        ) : (
          <Grid2><DateField label="First day" value={v.startDate} onChange={setStart} /><DateField label="Last day" value={v.endDate} onChange={(endDate) => set({ endDate })} /></Grid2>
        )}
        <Field grow label="Name" placeholder={v.kind === 'exam_period' ? 'e.g. Midterms' : 'e.g. Iqbal Day'} value={v.label} onChangeText={(label) => set({ label })} maxLength={100} />
    </EditWindow>
  );
}

export function MoveWindow({ today, slots, onClose, onClash }) {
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
    <EditWindow onClose={onClose} over="Moved class" title="Move a class" icon="calendar-range" save={save} saveLabel="Save">
        <Select label="Which class" placeholder="Pick a class" value={v.scheduleId} options={slots} onChange={(scheduleId) => set({ scheduleId })} />
        <WindowSwitch label="What happened" value={v.off ? 'off' : 'moved'} options={[{ value: 'moved', label: 'Another day' }, { value: 'off', label: 'Called off' }]} onChange={(x) => set({ off: x === 'off' })} />
        <DateField label="It was on" value={v.fromDate} onChange={(fromDate) => set({ fromDate })} />
        {v.off ? null : (
          <>
            <DateField label="Now on" value={v.toDate} onChange={(toDate) => set({ toDate })} />
            <Grid2><TimeField label="New start" placeholder="Same" value={v.startTime} onChange={(startTime) => set({ startTime })} clearable /><TimeField label="New end" placeholder="Same" value={v.endTime} onChange={(endTime) => set({ endTime })} clearable /></Grid2>
          </>
        )}
        <Field label="Note" placeholder="Anything to remember" value={v.note} onChangeText={(note) => set({ note })} maxLength={200} />
    </EditWindow>
  );
}

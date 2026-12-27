import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import ClassTimes from '@/features/ClassTimes';
import { del, post, put } from '@/lib/api';
import { useAction, useData } from '@/lib/data';
import { slotProblem, toNumber } from '@/lib/forms';
import { afterChange } from '@/lib/save';
import { asksAfter, NEVER_ASK } from '@/lib/study';
import { useForm } from '@/lib/useForm';
import { SUBJECT_COLOURS } from '@/theme/tokens';
import { ListRow, Switch } from '@/ui/bits';
import ColourPick from '@/ui/ColourPick';
import { WindowSwitch } from '@/ui/EditWindow';
import { Field, Select } from '@/ui/Field';
import FormScreen from '@/ui/FormScreen';
import Screen, { BackHeader, Grid2 } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';

const PARTS = [{ value: 'about', label: 'About' }, { value: 'times', label: 'Class times' }, { value: 'more', label: 'Reminders' }];
const GRADES = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C'];
const LEADS = [[null, 'Use my usual time'], [5, '5 minutes before'], [10, '10 minutes before'], [15, '15 minutes before'], [30, '30 minutes before'], [60, '1 hour before']].map(([value, label]) => ({ value, label }));

export default function EditSubject() {
  const { id } = useLocalSearchParams();
  const subjects = useData('/subjects');
  const s = id ? subjects.data?.find((x) => x.id === id) : null;
  if (id && !s) return <Screen data={subjects} head={<BackHeader title="Edit subject" />} />;
  return <Form key={id || 'new'} s={s} count={subjects.data?.length || 0} />;
}

function Form({ s, count }) {
  const toast = useToast();
  const [tried, setTried] = useState(false);
  const [part, setPart] = useState('about');
  const form = useForm({
    name: s?.name || '', code: s?.code || '', color: s?.color || SUBJECT_COLOURS[count % SUBJECT_COLOURS.length].hex, instructor: s?.instructor || '',
    creditHours: s ? String(s.creditHours ?? '') : '3', term: s?.term || '', targetGrade: s?.targetGrade || '', remindBefore: s?.remindBefore ?? null,
    ask: s ? asksAfter(s) : true, schedule: (s?.schedule || []).map((x) => ({ ...x })),
  }, { draft: s ? null : 'subject', fallback: '/subjects' });
  const v = form.values;

  const save = useAction(async () => {
    if (!v.name.trim()) throw new Error('Type the subject name');
    if (v.schedule.some(slotProblem)) throw new Error('Check the class times');
    const { ask, ...rest } = v;
    const minutes = s && asksAfter(s) ? s.attendanceAfter : null;
    const body = { ...rest, name: v.name.trim(), code: v.code.trim() || null, instructor: v.instructor.trim() || null, term: v.term.trim() || null, targetGrade: v.targetGrade || null, creditHours: toNumber(v.creditHours) ?? 0, attendanceAfter: ask ? minutes : NEVER_ASK, schedule: v.schedule.map(({ day, start, end, room }) => ({ day, start, end: end || null, room: room?.trim() || null })) };
    // Sending the times makes the server set them again, which forgets any class a teacher moved.
    if (s && JSON.stringify(v.schedule) === JSON.stringify(s.schedule || [])) delete body.schedule;
    if (s) await put(`/subjects/${s.id}`, body); else await post('/subjects', body);
    await afterChange();
    toast(s ? 'Subject saved' : `${body.name} added`);
    form.leave();
  });
  const archive = useAction(async () => {
    await put(`/subjects/${s.id}`, { ...s, schedule: undefined, isArchived: !s.isArchived }); // no times: moved classes stay
    await afterChange();
    toast(s.isArchived ? 'Back in this term' : 'Subject archived');
    router.dismissTo('/subjects');
  });
  const remove = useAction(async () => { await del(`/subjects/${s.id}`); await afterChange(); toast('Subject deleted'); router.dismissTo('/subjects'); });

  const bad = tried && !v.name.trim() ? 'about' : tried && v.schedule.some(slotProblem) ? 'times' : null;
  return (
    <FormScreen over={s ? 'Edit subject' : 'New subject'} title={s ? `Edit "${s.name}"` : 'Add a subject'} icon={s ? 'pencil' : 'plus'} color={v.color} form={form} save={{ ...save, run: () => { setTried(true); if (!v.name.trim()) setPart('about'); else if (v.schedule.some(slotProblem)) setPart('times'); return save.run(); } }}
      saveLabel={s ? 'Save changes' : 'Add subject'} remove={s ? remove : null} ask={s ? { title: `Delete ${s.name}?`, text: 'Its classes, grades and attendance go with it. This cannot be undone.' } : null}
      top={<WindowSwitch label="Parts of the subject" value={part} onChange={setPart} options={PARTS.map((p) => ({ ...p, label: bad === p.value ? `${p.label} !` : p.label }))} />}>
      {part === 'about' ? (
        <>
          <Field grow icon="book-open" label="Name" placeholder="e.g. Data Structures" value={v.name} onChangeText={(name) => form.set({ name })} error={tried && !v.name.trim() ? 'Type the subject name' : ''} maxLength={120} />
          <Grid2>
            <Field label="Code" placeholder="CS201" value={v.code} onChangeText={(code) => form.set({ code })} autoCapitalize="characters" maxLength={30} />
            <Field label="Credits" placeholder="3" value={v.creditHours} onChangeText={(creditHours) => form.set({ creditHours })} keyboardType="decimal-pad" maxLength={4} />
          </Grid2>
          <Field icon="user" label="Teacher" placeholder="Dr. Khan" value={v.instructor} onChangeText={(instructor) => form.set({ instructor })} autoCapitalize="words" maxLength={120} />
          <Grid2>
            <Field label="Term" placeholder="Fall 2026" value={v.term} onChangeText={(term) => form.set({ term })} maxLength={40} />
            <Select label="Target grade" value={v.targetGrade} placeholder="None" options={[{ value: '', label: 'None' }, ...GRADES.map((g) => ({ value: g, label: g }))]} onChange={(targetGrade) => form.set({ targetGrade })} />
          </Grid2>
          <ColourPick value={v.color} options={SUBJECT_COLOURS} onChange={(color) => form.set({ color })} />
        </>
      ) : part === 'times' ? <ClassTimes schedule={v.schedule} onChange={(fn) => form.set((x) => ({ schedule: fn(x.schedule) }))} tried={tried} /> : (
        <>
          <Select icon="bell" label="Remind me" value={v.remindBefore} options={LEADS.some((l) => l.value === v.remindBefore) ? LEADS : [...LEADS, { value: v.remindBefore, label: `${v.remindBefore} minutes before` }]} onChange={(remindBefore) => form.set({ remindBefore })} />
          <ListRow title={'Ask "Did you attend?"'} sub="After this class ends" right={<Switch on={v.ask} onChange={(ask) => form.set({ ask })} label="Ask Did you attend" />} style={{ paddingHorizontal: 0 }} />
          {s ? <ListRow icon="archive" title={s.isArchived ? 'Bring back to this term' : 'Archive subject'} sub={archive.error || 'Still counted in your CGPA'} chevron onPress={archive.busy ? undefined : archive.run} style={{ paddingHorizontal: 0 }} /> : null}
        </>
      )}
    </FormScreen>
  );
}

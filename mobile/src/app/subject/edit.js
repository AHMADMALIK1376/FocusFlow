import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import ClassTimes from '@/features/ClassTimes';
import { del, post, put } from '@/lib/api';
import { useAction, useData } from '@/lib/data';
import { slotProblem, toNumber } from '@/lib/forms';
import { afterChange } from '@/lib/save';
import { asksAfter, NEVER_ASK } from '@/lib/study';
import { useForm } from '@/lib/useForm';
import { onColour } from '@/theme/colour';
import { LIGHT, SUBJECT_COLOURS } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, ListRow, Row, Switch } from '@/ui/bits';
import { Field, Select } from '@/ui/Field';
import FormScreen from '@/ui/FormScreen';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen, { BackHeader, Grid2, Section } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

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
  const t = useTheme();
  const toast = useToast();
  const [tried, setTried] = useState(false);
  const form = useForm({
    name: s?.name || '', code: s?.code || '', color: s?.color || SUBJECT_COLOURS[count % SUBJECT_COLOURS.length].hex, instructor: s?.instructor || '',
    creditHours: s ? String(s.creditHours ?? '') : '3', term: s?.term || '', targetGrade: s?.targetGrade || '', remindBefore: s?.remindBefore ?? null,
    ask: s ? asksAfter(s) : true, schedule: (s?.schedule || []).map((x) => ({ ...x })),
  }, { draft: s ? null : 'subject', fallback: '/subjects' });
  const v = form.values;

  const save = useAction(async () => {
    setTried(true);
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

  return (
    <FormScreen title={s ? 'Edit subject' : 'Add subject'} form={form} save={save} remove={s ? remove : null}
      ask={s ? { button: 'Delete subject', title: `Delete ${s.name}?`, text: 'Its classes, grades and attendance go with it. This cannot be undone.' } : null}
      end={(
        <>
          <Section title="Class times" small>
            <ClassTimes schedule={v.schedule} onChange={(fn) => form.set((x) => ({ schedule: fn(x.schedule) }))} tried={tried} />
          </Section>
          <Section title="Reminders" small>
            <View style={{ gap: 12 }}>
              <Select label="Remind me" value={v.remindBefore} options={LEADS.some((l) => l.value === v.remindBefore) ? LEADS : [...LEADS, { value: v.remindBefore, label: `${v.remindBefore} minutes before` }]} onChange={(remindBefore) => form.set({ remindBefore })} />
              <Card pad={4}><ListRow title={'Ask "Did you attend?"'} sub="After this class ends" right={<Switch on={v.ask} onChange={(ask) => form.set({ ask })} label="Ask Did you attend" />} /></Card>
            </View>
          </Section>
          {s ? (
            <Card pad={4}>
              <ListRow icon="archive" title={s.isArchived ? 'Bring back to this term' : 'Archive subject'} sub={archive.error || 'Still counted in your CGPA'} chevron onPress={archive.busy ? undefined : archive.run} />
            </Card>
          ) : null}
        </>
      )}>
      <Field label="Subject name" placeholder="e.g. Data Structures" value={v.name} onChangeText={(name) => form.set({ name })} error={tried && !v.name.trim() ? 'Type the subject name' : ''} maxLength={120} />
      <Field label="Code" placeholder="CS201" value={v.code} onChangeText={(code) => form.set({ code })} autoCapitalize="characters" maxLength={30} />
      <View style={{ gap: 8 }}>
        <Txt v="label">Colour</Txt>
        <Row style={{ flexWrap: 'wrap', gap: 6 }}>
          {[...SUBJECT_COLOURS, ...(SUBJECT_COLOURS.some((c) => c.hex.toLowerCase() === v.color.toLowerCase()) ? [] : [{ name: 'Current colour', hex: v.color }])].map((c) => {
            const on = c.hex.toLowerCase() === v.color.toLowerCase();
            return (
              <Press key={c.hex} label={c.name} selected={on} onPress={() => form.set({ color: c.hex })} style={{ padding: 2, borderRadius: 99, borderWidth: 3, borderColor: on ? t.c.ink : 'transparent' }}>
                <View style={{ width: 38, height: 38, borderRadius: 99, backgroundColor: c.hex, alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" c={onColour(c.hex, t.c.onBrand, LIGHT.c.logo)} /> : null}</View>
              </Press>
            );
          })}
        </Row>
      </View>
      <Field label="Teacher" placeholder="Dr. Khan" value={v.instructor} onChangeText={(instructor) => form.set({ instructor })} autoCapitalize="words" maxLength={120} />
      <Grid2>
        <Field label="Credits" placeholder="3" value={v.creditHours} onChangeText={(creditHours) => form.set({ creditHours })} keyboardType="decimal-pad" maxLength={4} />
        <Select label="Target grade" value={v.targetGrade} placeholder="None" options={[{ value: '', label: 'None' }, ...GRADES.map((g) => ({ value: g, label: g }))]} onChange={(targetGrade) => form.set({ targetGrade })} />
      </Grid2>
      <Field label="Term" placeholder="Fall 2026" value={v.term} onChangeText={(term) => form.set({ term })} maxLength={40} />
    </FormScreen>
  );
}

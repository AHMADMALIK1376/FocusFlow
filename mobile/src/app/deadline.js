import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { del, post, put } from '@/lib/api';
import { useAction, useAll } from '@/lib/data';
import { toNumber } from '@/lib/forms';
import { afterChange } from '@/lib/save';
import { isCurrent, TYPES } from '@/lib/study';
import { useForm } from '@/lib/useForm';
import { Pill, Row } from '@/ui/bits';
import { DateField, Field, Select, TimeField } from '@/ui/Field';
import FormScreen from '@/ui/FormScreen';
import Screen, { BackHeader, Grid2 } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

export const subjectOptions = (subjects, keep) => [
  { value: null, label: 'No subject' },
  ...(subjects || []).filter((s) => isCurrent(s) || s.id === keep).map((s) => ({ value: s.id, label: s.name })),
];

export default function EditDeadline() {
  const { id, subjectId } = useLocalSearchParams();
  const d = useAll({ exams: '/exams', subjects: '/subjects' });
  const item = id ? d.exams?.find((x) => x.id === id) : null;
  if (id && !item) return <Screen data={d} head={<BackHeader title="Edit deadline" />}><Txt>This deadline is gone. It was deleted, here or on the web.</Txt></Screen>;
  return <Form key={id || 'new'} item={item} subjects={d.subjects} subjectId={subjectId} />;
}

function Form({ item, subjects, subjectId }) {
  const toast = useToast();
  const [tried, setTried] = useState(false);
  const form = useForm({
    title: item?.title || '', type: item?.type || 'Exam', subjectId: item?.subjectId || subjectId || null, date: item?.date || '', time: item?.time || '',
    duration: item?.duration ? String(item.duration) : '', location: item?.location || '', notes: item?.notes || '',
  }, { draft: item ? null : 'deadline', fallback: '/plan' });
  const v = form.values;
  const save = useAction(async () => {
    setTried(true);
    if (!v.title.trim()) throw new Error('Type a title');
    if (!v.date) throw new Error('Pick a date');
    const body = { ...v, title: v.title.trim(), time: v.time || null, duration: toNumber(v.duration), location: v.location.trim() || null, notes: v.notes.trim() || null };
    if (item) await put(`/exams/${item.id}`, body); else await post('/exams', body);
    await afterChange();
    toast(item ? 'Deadline saved' : 'Deadline added');
    form.leave();
  });
  const remove = useAction(async () => { await del(`/exams/${item.id}`); await afterChange(); toast('Deadline deleted'); router.dismissTo('/plan'); });
  return (
    <FormScreen title={item ? 'Edit deadline' : 'Add deadline'} form={form} save={save} remove={item ? remove : null} ask={item ? { title: `Delete ${item.title}?`, text: 'Its reminders go with it. This cannot be undone.' } : null}>
      <Field label="Title" placeholder="e.g. Midterm" value={v.title} onChangeText={(title) => form.set({ title })} error={tried && !v.title.trim() ? 'Type a title' : ''} maxLength={200} />
      <View style={{ gap: 8 }}>
        <Txt v="label">Type</Txt>
        <Row style={{ flexWrap: 'wrap', gap: 8 }}>{TYPES.map((x) => <Pill key={x} active={x === v.type} onPress={() => form.set({ type: x })}>{x}</Pill>)}</Row>
      </View>
      <Select label="Subject" value={v.subjectId} options={subjectOptions(subjects, v.subjectId)} onChange={(x) => form.set({ subjectId: x })} />
      <Grid2>
        <DateField label="Date" value={v.date} onChange={(date) => form.set({ date })} error={tried && !v.date ? 'Pick a date' : ''} />
        <TimeField label="Time" value={v.time} onChange={(time) => form.set({ time })} clearable />
      </Grid2>
      <Field label="Length in minutes" placeholder="120" value={v.duration} onChangeText={(duration) => form.set({ duration: duration.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={4} />
      <Field label="Location" placeholder="Room 204" value={v.location} onChangeText={(location) => form.set({ location })} maxLength={120} />
      <Field label="Notes" placeholder="Anything to remember" value={v.notes} onChangeText={(notes) => form.set({ notes })} multiline maxLength={2000} />
    </FormScreen>
  );
}

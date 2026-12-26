import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { API_URL, del, post, put } from '@/lib/api';
import { useAction, useAll } from '@/lib/data';
import { subjectOptions } from '@/lib/forms';
import { openWeb } from '@/lib/links';
import { afterChange } from '@/lib/save';
import { columnOf, COLUMNS } from '@/lib/study';
import { useForm } from '@/lib/useForm';
import { Card, ListRow, Segments } from '@/ui/bits';
import { DateField, Field, Select } from '@/ui/Field';
import FormScreen from '@/ui/FormScreen';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

export default function EditAssignment() {
  const { id, subjectId } = useLocalSearchParams();
  const d = useAll({ assignments: '/assignments', subjects: '/subjects' });
  const item = id ? d.assignments?.find((x) => x.id === id) : null;
  if (id && !item) return <Screen data={d} head={<BackHeader title="Assignment" />}><Txt>This assignment is gone. It was deleted, here or on the web.</Txt></Screen>;
  return <Form key={id || 'new'} item={item} subjects={d.subjects} subjectId={subjectId} />;
}

function Form({ item, subjects, subjectId }) {
  const toast = useToast();
  const [tried, setTried] = useState(false);
  const form = useForm({ title: item?.title || '', subjectId: item?.subjectId || subjectId || null, columnId: item ? columnOf(item) : 'col-todo', dueDate: item?.dueDate?.slice(0, 10) || '', note: item?.note || '' }, { draft: item ? null : 'assignment', fallback: '/plan?view=assignments' });
  const v = form.values;
  const save = useAction(async () => {
    setTried(true);
    if (!v.title.trim()) throw new Error('Type a title');
    const body = { title: v.title.trim(), note: v.note.trim(), subjectId: v.subjectId, dueDate: v.dueDate || null };
    if (item) {
      await put(`/assignments/${item.id}`, body);
      if (columnOf(item) !== v.columnId) await put(`/assignments/${item.id}/move`, { columnId: v.columnId, order: item.order || 0 });
    } else await post('/assignments', { ...body, columnId: v.columnId });
    await afterChange();
    toast(item ? 'Assignment saved' : 'Assignment added');
    form.leave();
  });
  const remove = useAction(async () => { await del(`/assignments/${item.id}`); await afterChange(); toast('Assignment deleted'); router.dismissTo('/plan?view=assignments'); });
  // The server keeps a subject once one is set, so "No subject" is only offered while there is none.
  const options = subjectOptions(subjects, v.subjectId).slice(item?.subjectId ? 1 : 0);
  return (
    <FormScreen title={item ? item.title : 'Add assignment'} form={form} save={save} remove={item ? remove : null} ask={item ? { title: `Delete ${item.title}?`, text: 'This cannot be undone.' } : null}
      end={item?.files?.length ? (
        <Section title="Teacher's files" small>
          <Card pad={4}>{item.files.map((f) => <ListRow key={f.id || f.name} icon="paperclip" title={f.name} sub="Opens in your browser. Log in there once" chevron onPress={() => openWeb(`${API_URL}/lms/file/${encodeURIComponent(f.id)}`)} />)}</Card>
        </Section>
      ) : null}>
      <Field grow label="Title" placeholder="e.g. Lab report" value={v.title} onChangeText={(title) => form.set({ title })} error={tried && !v.title.trim() ? 'Type a title' : ''} maxLength={200} />
      <Select label="Subject" value={v.subjectId} options={options} onChange={(x) => form.set({ subjectId: x })} />
      <View style={{ gap: 8 }}>
        <Txt v="label">Status</Txt>
        <Segments label="Status" value={v.columnId} options={COLUMNS.map((c) => ({ value: c.id, label: c.label }))} onChange={(columnId) => form.set({ columnId })} />
      </View>
      <DateField label="Due date" value={v.dueDate} onChange={(dueDate) => form.set({ dueDate })} />
      <Field label="Note" placeholder="Anything to remember" value={v.note} onChangeText={(note) => form.set({ note })} multiline maxLength={2000} />
    </FormScreen>
  );
}

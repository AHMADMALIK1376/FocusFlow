import React, { useState } from 'react';
import { View } from 'react-native';
import { del, post, put } from '@/lib/api';
import { useAction } from '@/lib/data';
import { ymd } from '@/lib/dates';
import { toNumber } from '@/lib/forms';
import { afterChange } from '@/lib/save';
import EditWindow, { WindowChips } from '@/ui/EditWindow';
import { Field, Label } from '@/ui/Field';
import { Grid2 } from '@/ui/Screen';
import { ConfirmDelete } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

export const SECTIONS = [['Quizzes', ['Quiz']], ['Assignments', ['Assignment']], ['Exams', ['Midterm', 'Final']], ['Project', ['Project']], ['Other', ['Other']]];
const KINDS = SECTIONS.flatMap(([, kinds]) => kinds);
export const kindOf = (g) => (KINDS.includes(g.category) ? g.category : 'Other');
const plain = (n) => String(Math.round(Number(n) * 100) / 100);

// Add or change one result. kind: what a new one starts as.
export default function MarksWindow({ open, item, kind, subjectId, onClose }) {
  const toast = useToast();
  const [edits, setEdits] = useState({}); // only what was typed, so the rest stays exactly as saved
  const v = { category: item ? kindOf(item) : KINDS.includes(kind) ? kind : 'Quiz', title: item?.title || '', score: item?.score != null ? plain(item.score) : '', maxScore: item?.maxScore != null ? plain(item.maxScore) : '', weight: item?.weight ? plain(item.weight) : '', ...edits };
  const [deleting, setDeleting] = useState(false);
  const set = (p) => setEdits((x) => ({ ...x, ...p }));
  const save = useAction(async () => {
    const [score, maxScore, weight] = [v.score, v.maxScore, v.weight].map(toNumber);
    if (!v.title.trim()) throw new Error('Type a name, like Quiz 3');
    if ((v.score.trim() && score == null) || (v.maxScore.trim() && maxScore == null) || (v.weight.trim() && weight == null)) throw new Error('Marks and weight must be numbers');
    if (!(maxScore > 0)) throw new Error('Type what the marks are out of');
    if (score != null && score < 0) throw new Error('Marks cannot be below 0');
    if (weight != null && (weight < 0 || weight > 100)) throw new Error('Weight is between 0 and 100');
    const body = { title: v.title.trim(), category: v.category, score, maxScore, weight: weight ?? 0, gradedDate: item ? item.gradedDate || null : ymd(new Date()) };
    if (item) for (const k of ['category', 'score', 'maxScore', 'weight']) if (!(k in edits)) body[k] = item[k];
    if (item) await put(`/grades/${item.id}`, body); else await post('/grades', { ...body, subjectId });
    onClose();
    await afterChange();
    toast(item ? 'Marks saved' : 'Marks added');
  });
  const remove = useAction(async () => { await del(`/grades/${item.id}`); setDeleting(false); onClose(); await afterChange(); toast('Marks deleted'); });
  return (
    <>
      <EditWindow open={open && !deleting} onClose={onClose} over={item ? 'Edit marks' : 'New marks'} title={item ? `Edit "${item.title}"` : 'Add marks'} icon={item ? 'pencil' : 'plus'} tone="sage" save={save} saveLabel={item ? 'Save changes' : 'Add marks'} onDelete={item ? () => setDeleting(true) : null}>
        <View><Label>Type</Label><WindowChips value={v.category} options={KINDS} onChange={(category) => set({ category })} /></View>
        <Field grow icon="award" label="Name" placeholder="Quiz 3" value={v.title} onChangeText={(title) => set({ title })} maxLength={120} />
        <Grid2>
          <Field label="Marks" placeholder="8" value={v.score} onChangeText={(score) => set({ score })} keyboardType="decimal-pad" maxLength={7} />
          <Field label="Out of" placeholder="10" value={v.maxScore} onChangeText={(maxScore) => set({ maxScore })} keyboardType="decimal-pad" maxLength={7} />
          <Field label="Weight %" placeholder="5" value={v.weight} onChangeText={(weight) => set({ weight })} keyboardType="decimal-pad" maxLength={5} />
        </Grid2>
        <Txt v="caption" c="muted">Leave the marks empty if you do not have them yet</Txt>
      </EditWindow>
      {item ? <ConfirmDelete open={deleting} onClose={() => setDeleting(false)} title={`Delete ${item.title}?`} text="Your grade is worked out again without it. This cannot be undone." onConfirm={remove.run} busy={remove.busy} error={remove.error} /> : null}
    </>
  );
}

import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { subjectGrade } from '@web/features/grades/gpa';
import { del, post, put } from '@/lib/api';
import { useAction, useAll } from '@/lib/data';
import { ymd } from '@/lib/dates';
import { toNumber } from '@/lib/forms';
import { afterChange } from '@/lib/save';
import { gpaText, targetLine } from '@/lib/study';
import { Badge, Card, Dot, EmptyState, ListRow, Pill, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import { Field } from '@/ui/Field';
import Folder, { FTxt } from '@/ui/Folder';
import Screen, { BackHeader, Grid2, Pairs, Section } from '@/ui/Screen';
import { ConfirmDelete, Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

const SECTIONS = [['Quizzes', ['Quiz']], ['Assignments', ['Assignment']], ['Exams', ['Midterm', 'Final']], ['Project', ['Project']], ['Other', ['Other']]];
const KINDS = SECTIONS.flatMap(([, kinds]) => kinds);
const kindOf = (g) => (KINDS.includes(g.category) ? g.category : 'Other');
const plain = (n) => String(Math.round(Number(n) * 100) / 100);
const marksOf = (x) => (x.score == null ? 'Not yet' : `${plain(x.score)} / ${plain(x.maxScore)}`);
const weightOf = (x) => (Number(x.weight) ? `Weight ${plain(x.weight)}%` : 'No weight set');

// X3: add or change one result.
function MarksSheet({ open, item, subjectId, onClose }) {
  const toast = useToast();
  const [edits, setEdits] = useState({}); // only what was typed, so the rest stays exactly as saved
  const v = { category: item ? kindOf(item) : 'Quiz', title: item?.title || '', score: item?.score != null ? plain(item.score) : '', maxScore: item?.maxScore != null ? plain(item.maxScore) : '', weight: item?.weight ? plain(item.weight) : '', ...edits };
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
      <Sheet open={open && !deleting} onClose={onClose} title={item ? 'Edit marks' : 'Add marks'}>
        <View style={{ gap: 16 }}>
          <View style={{ gap: 8 }}>
            <Txt v="label">Type</Txt>
            <Row style={{ flexWrap: 'wrap', gap: 8 }}>{KINDS.map((k) => <Pill key={k} active={k === v.category} onPress={() => set({ category: k })}>{k}</Pill>)}</Row>
          </View>
          <Field grow label="Name" placeholder="Quiz 3" value={v.title} onChangeText={(title) => set({ title })} maxLength={120} />
          <Grid2>
            <Field label="Marks you got" placeholder="8" value={v.score} onChangeText={(score) => set({ score })} keyboardType="decimal-pad" maxLength={7} hint="Leave empty if not yet" />
            <Field label="Out of" placeholder="10" value={v.maxScore} onChangeText={(maxScore) => set({ maxScore })} keyboardType="decimal-pad" maxLength={7} />
          </Grid2>
          <Field label="Weight, as a percentage" placeholder="5" value={v.weight} onChangeText={(weight) => set({ weight })} keyboardType="decimal-pad" maxLength={5} />
          {save.error ? <Txt v="label" c="focusInk">{save.error}</Txt> : null}
          <Button onPress={save.run} busy={save.busy}>Save</Button>
          {item ? <Button kind="ghost" size="md" icon="trash-2" ink="danger" onPress={() => setDeleting(true)}>Delete</Button> : null}
        </View>
      </Sheet>
      {item ? <ConfirmDelete open={deleting} onClose={() => setDeleting(false)} title={`Delete ${item.title}?`} text="Your grade is worked out again without it. This cannot be undone." onConfirm={remove.run} busy={remove.busy} error={remove.error} /> : null}
    </>
  );
}

export default function SubjectGrades() {
  const { id, add } = useLocalSearchParams();
  const [sheet, setSheet] = useState(null); // 'new' or a grade
  useEffect(() => { if (add) { setSheet('new'); router.setParams({ add: undefined }); } }, [add]);
  const d = useAll({ subjects: '/subjects', grades: '/grades' });
  const s = d.subjects?.find((x) => x.id === id);
  const items = (d.grades || []).filter((g) => g.subjectId === id);
  // A result with no marks yet is a plan, not a zero.
  const marked = items.filter((g) => g.score != null);
  const g = subjectGrade(marked);
  const target = s?.targetGrade ? targetLine(s.targetGrade, marked) : null;
  return (
    <>
      <Screen logo tab="progress" data={d} head={<BackHeader title={s?.name || 'Grades'} dot={s ? <Dot color={s.color} size={12} /> : null} />}
        dock={s ? <Button icon="plus" onPress={() => setSheet('new')}>Add marks</Button> : null}>
        <Grid2>
          <Folder tone="brand" icon="chart-column" label="Percentage"><FTxt v="huge">{g ? `${Math.round(g.percent)}%` : '--'}</FTxt><FTxt>of marks so far</FTxt></Folder>
          <Folder tone="sage" icon="award" label="Letter"><FTxt v="huge">{g?.letter || '--'}</FTxt><FTxt>{g ? `${gpaText(g.points)} grade points` : 'No marks yet'}</FTxt></Folder>
        </Grid2>
        {target ? <Badge tone="sun" icon="target">{target}</Badge> : null}
        {!items.length ? <EmptyState pose="paper" title="No marks yet" text="Add your first quiz, assignment or exam result" /> : null}
        {SECTIONS.map(([title, kinds]) => {
          const list = items.filter((x) => kinds.includes(kindOf(x)));
          if (!list.length) return null;
          return (
            <Section key={title} title={title}>
              {title === 'Exams' ? (
                <Pairs>
                  {list.map((x) => (
                    <Folder key={x.id} tone={x.category === 'Midterm' ? 'coral' : 'neutral'} icon="graduation-cap" label={x.category} onPress={() => setSheet(x)} name={`${x.title}, ${marksOf(x)}. Change`}>
                      <FTxt v={x.score == null ? 'mid' : 'big'}>{marksOf(x)}</FTxt><FTxt>{[x.title === x.category ? '' : x.title, weightOf(x)].filter(Boolean).join(' · ')}</FTxt>
                    </Folder>
                  ))}
                </Pairs>
              ) : <Card pad={4}>{list.map((x) => <ListRow key={x.id} title={x.title} sub={weightOf(x)} value={marksOf(x)} onPress={() => setSheet(x)} />)}</Card>}
            </Section>
          );
        })}
      </Screen>
      {sheet ? <MarksSheet key={sheet.id || 'new'} open item={sheet === 'new' ? null : sheet} subjectId={id} onClose={() => setSheet(null)} /> : null}
    </>
  );
}

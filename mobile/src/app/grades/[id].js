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
import Screen, { BackHeader, Grid2, Section } from '@/ui/Screen';
import { ConfirmDelete, Sheet } from '@/ui/Sheet';
import Tile from '@/ui/Tile';
import { useToast } from '@/ui/Toast';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

const GROUPS = [['Quiz', 'Quizzes'], ['Assignment', 'Assignments'], ['Midterm', 'Midterm'], ['Final', 'Final'], ['Project', 'Project'], ['Other', 'Other']];
const KINDS = GROUPS.map(([k]) => k);
const kindOf = (g) => (KINDS.includes(g.category) ? g.category : 'Other');
const plain = (n) => String(Math.round(Number(n) * 100) / 100);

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
      <Screen tab="progress" data={d} head={<View style={{ gap: 20 }}><TopBar /><BackHeader title={s?.name || 'Grades'} dot={s ? <Dot color={s.color} size={12} /> : null} /></View>}
        dock={s ? <Button icon="plus" onPress={() => setSheet('new')}>Add marks</Button> : null}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {[['Percentage', g ? `${Math.round(g.percent)}%` : '--', 'coral'], ['Letter', g?.letter || '--', 'sage'], ['Grade points', g ? gpaText(g.points) : '--', 'surface']].map(([label, value, fill]) => (
            <View key={label} style={{ flex: 1, minWidth: 0 }}><Tile pad={12} fill={fill} value={value} label={label} /></View>
          ))}
        </View>
        {target ? <Badge tone="sun" icon="target">{target}</Badge> : null}
        {!items.length ? <EmptyState pose="paper" title="No marks yet" text="Add your first quiz, assignment or exam result" /> : null}
        {GROUPS.map(([kind, title]) => {
          const list = items.filter((x) => kindOf(x) === kind);
          return list.length ? (
            <Section key={kind} title={title} small>
              <Card pad={4} tone={kind === 'Midterm' ? 'blush' : kind === 'Project' ? 'sage' : 'plain'}>
                {list.map((x) => <ListRow key={x.id} title={x.title} sub={Number(x.weight) ? `Weight ${plain(x.weight)}%` : 'No weight set'} value={x.score == null ? 'Not yet' : `${plain(x.score)} / ${plain(x.maxScore)}`} onPress={() => setSheet(x)} />)}
              </Card>
            </Section>
          ) : null;
        })}
      </Screen>
      {sheet ? <MarksSheet key={sheet.id || 'new'} open item={sheet === 'new' ? null : sheet} subjectId={id} onClose={() => setSheet(null)} /> : null}
    </>
  );
}

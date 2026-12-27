import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { TextLink } from '@/features/AuthFrame';
import LmsMarks from '@/features/LmsMarks';
import { useAction, useAll } from '@/lib/data';
import { toNumber } from '@/lib/forms';
import { setProfile, usePrefs } from '@/lib/prefs';
import { GPA_MAX, gpaText, pastTerms, targetGpa } from '@/lib/study';
import { Badge, Card, Dot, EmptyState, ListRow, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import { Field } from '@/ui/Field';
import Folder, { FTxt } from '@/ui/Folder';
import HeadActions from '@/ui/HeadActions';
import Ring from '@/ui/Ring';
import Screen, { BackHeader, Pairs, Section } from '@/ui/Screen';
import { Dialog, Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

function Target({ open, onClose, value, update }) {
  const toast = useToast();
  const [text, setText] = useState(value ? gpaText(value) : '');
  const save = useAction(async () => {
    const n = toNumber(text);
    if (text.trim() && (n == null || n <= 0 || n > GPA_MAX)) throw new Error('Type a number up to 4.0');
    await update(setProfile({ targetGpa: n }));
    toast(n ? 'Target saved' : 'Target removed');
    onClose();
  });
  return (
    <Dialog open={open} onClose={onClose} title="Your CGPA target">
      <Field label="Target, out of 4.0" value={text} onChangeText={setText} placeholder="3.60" keyboardType="decimal-pad" maxLength={4} error={save.error} autoFocus />
      <Row style={{ gap: 12 }}><Button kind="neu" style={{ flex: 1 }} onPress={onClose}>Cancel</Button><Button style={{ flex: 1 }} onPress={save.run} busy={save.busy}>Save</Button></Row>
    </Dialog>
  );
}

export default function Grades() {
  const d = useAll({ gpa: '/grades/gpa', subjects: '/subjects' }, {}, { lms: '/lms/grades' });
  const { prefs, update } = usePrefs();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false); // asking which subject the marks are for
  const target = targetGpa(prefs.profile);
  const cgpa = d.gpa?.cgpa;
  const rows = (d.gpa?.subjects || []).filter((s) => !s.isArchived);
  const past = pastTerms(d.gpa?.subjects, d.subjects);
  return (
    <>
      <Screen logo tab="progress" data={d} head={<BackHeader title="Grades" right={rows.length ? (
        <HeadActions main={{ label: 'Add', name: 'Add marks', onPress: () => setAdding(true) }} more={[{ icon: 'scan-line', label: 'Scan marks', onPress: () => router.push('/scan?kind=marks') }]} />
      ) : null} />}>
        {!d.gpa?.subjects?.length ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: 4 }}>
            <EmptyState pose="paper" title="No subjects yet" text="Add subjects and grade items to see your CGPA" />
            <Button icon="plus" onPress={() => router.push('/subject/edit')}>Add subject</Button>
          </View>
        ) : (
          <>
            <View style={{ alignItems: 'center', gap: 12, paddingVertical: 8 }}>
              <Ring size={180} stroke={14} value={((cgpa || 0) / GPA_MAX) * 100} label={cgpa == null ? 'No CGPA yet' : `CGPA ${gpaText(cgpa)} of 4.0`}>
                <Txt v="hero" style={{ fontSize: 38, lineHeight: 44 }} maxFontSizeMultiplier={1.1}>{gpaText(cgpa) || '--'}</Txt>
                <Txt v="bodySm" maxFontSizeMultiplier={1.1}>of 4.0</Txt>
              </Ring>
              <Row style={{ gap: 8 }}>
                {target ? <Badge tone="sun" icon="target">{cgpa != null && cgpa >= target ? `Target ${gpaText(target)}. You are there.` : `Target ${gpaText(target)}`}</Badge> : null}
                <TextLink onPress={() => setEditing(true)}>{target ? 'Change' : 'Set a target'}</TextLink>
              </Row>
            </View>
            {rows.length ? (
              <Section title="By subject">
                <Card pad={4}>
                  {rows.map((s) => (
                    <ListRow key={s.subjectId} onPress={() => router.push(`/grades/${s.subjectId}`)} label={`${s.name}, ${s.letter || 'no marks yet'}`}
                      title={<Row style={{ gap: 8 }}><Dot color={s.color} /><Txt v="label" style={{ fontSize: 15, flex: 1 }}>{s.name}</Txt></Row>}
                      sub={s.percent == null ? 'No marks yet' : `${Math.round(s.percent)}% · ${gpaText(s.points)} grade points`}
                      right={<Badge tone={s.letter ? 'sage' : 'muted'}>{s.letter || 'Add'}</Badge>} />
                  ))}
                </Card>
              </Section>
            ) : null}
            <LmsMarks groups={d.lms} />
            {past.length ? (
              <Section title="Past terms">
                <Txt v="bodySm" style={{ marginTop: -6, paddingHorizontal: 4 }}>Still counted in your CGPA</Txt>
                <Pairs>{past.map((x, i) => <Folder key={x.term} tone={i % 2 ? 'neutral' : 'sage'} icon="archive" label={x.term}><FTxt v="big">{gpaText(x.gpa)}</FTxt><FTxt>GPA</FTxt></Folder>)}</Pairs>
              </Section>
            ) : null}
          </>
        )}
      </Screen>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Which subject?">
        <View style={{ marginHorizontal: -12 }}>
          {rows.map((r) => <ListRow key={r.subjectId} title={r.name} chevron onPress={() => { setAdding(false); router.push(`/grades/${r.subjectId}?add=1`); }} />)}
        </View>
      </Sheet>
      {editing ? <Target open onClose={() => setEditing(false)} value={target} update={update} /> : null}
    </>
  );
}

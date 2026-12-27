import React, { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { subjectGrade } from '@web/features/grades/gpa';
import MarksWindow, { kindOf, SECTIONS } from '@/features/MarksWindow';
import { useAll } from '@/lib/data';
import { gpaText, targetLine } from '@/lib/study';
import { Badge, Card, Dot, EmptyState, ListRow } from '@/ui/bits';
import Folder, { FTxt } from '@/ui/Folder';
import { ActionLink } from '@/ui/HeadActions';
import Screen, { BackHeader, Grid2, Pairs, Section } from '@/ui/Screen';

const plain = (n) => String(Math.round(Number(n) * 100) / 100);
const marksOf = (x) => (x.score == null ? 'Not yet' : `${plain(x.score)} / ${plain(x.maxScore)}`);
const weightOf = (x) => (Number(x.weight) ? `Weight ${plain(x.weight)}%` : 'No weight set');

export default function SubjectGrades() {
  const { id, add, kind } = useLocalSearchParams();
  const [sheet, setSheet] = useState(null); // 'new', a new one of a kind ({ kind }), or a grade
  useEffect(() => { if (add) { setSheet(kind ? { kind } : 'new'); router.setParams({ add: undefined, kind: undefined }); } }, [add, kind]);
  const d = useAll({ subjects: '/subjects', grades: '/grades' });
  const s = d.subjects?.find((x) => x.id === id);
  const items = (d.grades || []).filter((g) => g.subjectId === id);
  // A result with no marks yet is a plan, not a zero.
  const marked = items.filter((g) => g.score != null);
  const g = subjectGrade(marked);
  const target = s?.targetGrade ? targetLine(s.targetGrade, marked) : null;
  return (
    <>
      <Screen logo tab="progress" data={d} head={<BackHeader title={s?.name || 'Grades'} dot={s ? <Dot color={s.color} size={12} /> : null} right={s ? <ActionLink label="Add" name="Add marks" onPress={() => setSheet('new')} /> : null} />}>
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
      {sheet ? <MarksWindow key={sheet.id || 'new'} open item={sheet.id ? sheet : null} kind={sheet.kind} subjectId={id} onClose={() => setSheet(null)} /> : null}
    </>
  );
}

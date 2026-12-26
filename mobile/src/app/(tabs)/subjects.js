import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useScrollToTop } from 'expo-router';
import { useAll, useNow } from '@/lib/data';
import { attendance, attendanceLevel, CALENDAR, isCurrent, nextClassOf, nextClassText, roomText } from '@/lib/study';
import { Badge, Card, EmptyState, ListRow, Row } from '@/ui/bits';
import Button, { IconButton } from '@/ui/Button';
import Fab from '@/ui/Fab';
import Folder, { FTxt, MixCard } from '@/ui/Folder';
import Icon from '@/ui/Icon';
import Screen, { Pairs, ScreenTitle } from '@/ui/Screen';

const LOOKS = ['filled', 'simple', 'simple', 'filled', 'plain'];

function SubjectCard({ s, row, now, calendar, look }) {
  const a = attendance(row);
  const level = attendanceLevel(a);
  const next = nextClassOf(s, now, calendar);
  return (
    <MixCard look={look} color={s.color} dot={s.color} label={s.code || 'Subject'} link={nextClassText(next)} onPress={() => router.push(`/subject/${s.id}`)}
      name={`${s.name}, attendance ${a.pct == null ? 'not marked yet' : `${a.pct} percent`}, ${nextClassText(next)}`}>
      <FTxt v="mid">{s.name}</FTxt>
      {next?.room ? <FTxt>{roomText(next.room)}</FTxt> : null}
      {a.below ? <Badge tone={level.tone} icon="triangle-alert" style={{ marginTop: 4 }}>{`Low ${a.pct}%`}</Badge>
        : a.pct == null ? <FTxt>Nothing marked yet</FTxt>
          : <Row style={{ alignItems: 'baseline', gap: 5, flexWrap: 'wrap', marginTop: 2 }}><FTxt v="mid" style={{ fontSize: 18 }}>{`${a.pct}%`}</FTxt><FTxt>attendance</FTxt></Row>}
    </MixCard>
  );
}

export default function Subjects() {
  const now = useNow();
  const scroll = useRef(null);
  useScrollToTop(scroll);
  const [showOld, setShowOld] = useState(false);
  const d = useAll({ subjects: '/subjects', overview: '/subject-attendance/overview' }, CALENDAR);
  const current = (d.subjects || []).filter(isCurrent);
  const old = (d.subjects || []).filter((s) => !isCurrent(s));
  const rowOf = (s) => d.overview?.subjects?.find((r) => r.id === s.id);

  return (
    <>
      <Screen logo ref={scroll} tabs data={d} gap={24} head={(
        <View style={{ gap: 16 }}>
          <ScreenTitle title="Subjects" sub={current.length ? `${current.length} subject${current.length === 1 ? '' : 's'} this term` : undefined}
            right={current.length ? <IconButton icon="scan-line" label="Scan timetable" onPress={() => router.push('/scan')} /> : null} />
        </View>
      )}>
        {current.length ? (
          <Pairs>
            {current.map((s, i) => <SubjectCard key={s.id} calendar={d} s={s} row={rowOf(s)} now={now} look={LOOKS[i % LOOKS.length]} />)}
            <Folder key="add" tone="sun" icon="plus" label="New" link="Add" onPress={() => router.push('/subject/edit')} name="Add a subject"><FTxt v="mid">Add a subject</FTxt><FTxt>Scan your timetable or type it in</FTxt></Folder>
          </Pairs>
        ) : (
          <View style={{ flex: 1, justifyContent: 'flex-end', gap: 4, paddingBottom: 24 }}>
            <EmptyState pose="book" title="No subjects yet" text="Import your timetable from a screenshot, or add courses one by one" />
            <View style={{ gap: 12 }}>
              <Button icon="scan-line" onPress={() => router.push('/scan')}>Scan timetable</Button>
              <Button kind="neu" icon="plus" onPress={() => router.push('/subject/edit')}>Add subject</Button>
            </View>
          </View>
        )}
        {old.length ? (
          <Card pad={4}>
            <ListRow icon="archive" title={`Archived, ${old.length} subject${old.length === 1 ? '' : 's'}`} right={<Icon name={showOld ? 'chevron-down' : 'chevron-right'} size={18} c="muted" />} onPress={() => setShowOld((v) => !v)} />
            {showOld ? old.map((s) => <ListRow key={s.id} title={s.name} sub={s.code} chevron style={{ paddingLeft: 64 }} onPress={() => router.push(`/subject/${s.id}`)} />) : null}
          </Card>
        ) : null}
      </Screen>
      {current.length ? <Fab /> : null}
    </>
  );
}

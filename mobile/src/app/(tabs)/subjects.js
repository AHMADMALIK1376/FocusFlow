import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useScrollToTop } from 'expo-router';
import { useAll, useNow } from '@/lib/data';
import { attendance, attendanceLevel, CALENDAR, isCurrent, nextClassOf, nextClassText, roomText } from '@/lib/study';
import { mix } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge, Card, EmptyState, ListRow, Row } from '@/ui/bits';
import Button, { IconButton } from '@/ui/Button';
import Clay from '@/ui/Clay';
import Fab from '@/ui/Fab';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen, { ScreenTitle } from '@/ui/Screen';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

function SubjectCard({ s, row, now, calendar }) {
  const t = useTheme();
  const a = attendance(row);
  const level = attendanceLevel(a);
  const next = nextClassOf(s, now, calendar);
  return (
    <Press onPress={() => router.push(`/subject/${s.id}`)} label={`${s.name}, attendance ${a.pct == null ? 'not marked yet' : `${a.pct} percent`}, ${nextClassText(next)}`} style={{ flexGrow: 1 }}>
      <Clay fill={mix(s.color || t.c.brand, t.c.surface, 0.14)} style={{ padding: 16, gap: 8, flexGrow: 1 }}>
        {s.code ? <Txt v="overline">{s.code}</Txt> : null}
        <Txt v="card" style={{ fontSize: 16, lineHeight: 22, flexGrow: 1 }} numberOfLines={3}>{s.name}</Txt>
        {next?.room ? <Txt v="caption">{roomText(next.room)}</Txt> : null}
        {a.below ? <Badge tone={level.tone} icon="triangle-alert">{`Low ${a.pct}%`}</Badge>
          : a.pct == null ? <Txt v="caption">Attendance not marked yet</Txt>
            : <Row style={{ alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}><Txt v="stat" style={{ fontSize: 20, lineHeight: 26 }}>{`${a.pct}%`}</Txt><Txt v="caption">attendance</Txt></Row>}
        <Txt v="caption" style={{ fontFamily: 'Nunito_700Bold' }}>{nextClassText(next)}</Txt>
      </Clay>
    </Press>
  );
}

export default function Subjects() {
  const now = useNow();
  const scroll = useRef(null);
  useScrollToTop(scroll);
  const [showOld, setShowOld] = useState(false);
  const d = useAll({ subjects: '/subjects', overview: '/subject-attendance/overview', ...CALENDAR });
  const current = (d.subjects || []).filter(isCurrent);
  const old = (d.subjects || []).filter((s) => !isCurrent(s));
  const rowOf = (s) => d.overview?.subjects?.find((r) => r.id === s.id);
  const pairs = [];
  for (let i = 0; i < current.length; i += 2) pairs.push(current.slice(i, i + 2));

  return (
    <>
      <Screen ref={scroll} tabs data={d} gap={24} head={(
        <View style={{ gap: 16 }}>
          <TopBar />
          <ScreenTitle title="Subjects" sub={current.length ? `${current.length} subject${current.length === 1 ? '' : 's'} this term` : undefined}
            right={current.length ? <IconButton icon="scan-line" label="Scan timetable" onPress={() => router.push('/scan')} /> : null} />
        </View>
      )}>
        {current.length ? (
          <View style={{ gap: 12 }}>
            {pairs.map((pair) => (
              <View key={pair[0].id} style={{ flexDirection: 'row', gap: 12 }}>
                {pair.map((s) => <View key={s.id} style={{ flex: 1, minWidth: 0 }}><SubjectCard calendar={d} s={s} row={rowOf(s)} now={now} /></View>)}
                {pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
              </View>
            ))}
          </View>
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

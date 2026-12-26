import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useData } from '@/lib/data';
import { attendance, attendanceLevel, LIMIT, shortName } from '@/lib/study';
import { Badge, Card, Dot, EmptyState, ListRow, Row } from '@/ui/bits';
import Bars from '@/ui/Bars';
import Button from '@/ui/Button';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

export default function Attendance() {
  const d = useData('/subject-attendance/overview');
  const rows = (d.data?.subjects || []).map((s) => ({ ...s, a: attendance(s) })).sort((x, y) => (x.a.pct ?? 101) - (y.a.pct ?? 101));
  const marked = rows.filter((s) => s.a.pct != null);
  return (
    <Screen tab="progress" data={d} loadingTiles={0} head={<View style={{ gap: 20 }}><TopBar /><BackHeader title="Attendance" /></View>}>
      {!rows.length ? (
        <View style={{ flex: 1, justifyContent: 'center', gap: 4 }}>
          <EmptyState pose="calendar" title="No classes yet" text="Add your timetable to start tracking attendance" />
          <Button icon="scan-line" onPress={() => router.push('/scan')}>Scan timetable</Button>
        </View>
      ) : (
        <>
          {marked.length ? (
            <Card tone="sage">
              <Bars height={206} limit={LIMIT} limitText={`${LIMIT}% limit`} items={marked.slice(0, 6).map((s) => ({ key: s.id, label: shortName(s.name), value: s.a.pct, text: `${s.a.pct}%`, color: s.color, name: `${s.name} ${s.a.pct} percent`, onPress: () => router.push(`/attendance/${s.id}`) }))} />
              {marked.length > 6 ? <Txt v="caption" c="muted" center style={{ marginTop: 8 }}>{`Lowest 6 of ${marked.length} subjects`}</Txt> : null}
            </Card>
          ) : null}
          <Section title="By subject">
            <Card pad={4}>
              {rows.map((s) => {
                const level = attendanceLevel(s.a);
                return (
                  <ListRow key={s.id} onPress={() => router.push(`/attendance/${s.id}`)} label={`${s.name}, ${s.a.pct == null ? 'nothing marked' : `${s.a.pct} percent, ${level.label}`}`}
                    title={<Row style={{ gap: 8 }}><Dot color={s.color} /><Txt v="label" style={{ fontSize: 15, flex: 1 }} numberOfLines={1}>{s.name}</Txt></Row>}
                    sub={s.a.pct == null ? 'Nothing marked yet' : `${s.a.pct}% attended`} right={<Badge tone={level.tone} icon={level.icon}>{level.label}</Badge>} />
                );
              })}
            </Card>
          </Section>
        </>
      )}
    </Screen>
  );
}

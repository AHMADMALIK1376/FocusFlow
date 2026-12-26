import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { subjectGrade } from '@web/features/grades/gpa';
import AttendanceSheet from '@/features/AttendanceSheet';
import { useAll, useNow } from '@/lib/data';
import { countdownShort, DAYS, minutesNow, nearDay, timeSpan, ymd } from '@/lib/dates';
import { attendance, CALENDAR, classesOnDate, deadlines, marksOn, roomText, soonTone, withState } from '@/lib/study';
import { mix } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge, Card, EmptyState, Flo, ListRow, Row } from '@/ui/bits';
import Button, { IconButton } from '@/ui/Button';
import Clay from '@/ui/Clay';
import Ring from '@/ui/Ring';
import Screen, { goBack, Grid2, Section } from '@/ui/Screen';
import { Part } from '@/ui/Status';
import Tile from '@/ui/Tile';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';
import { TextLink } from '@/features/AuthFrame';

export default function Subject() {
  const { id } = useLocalSearchParams();
  const t = useTheme();
  const now = useNow();
  const [sheet, setSheet] = useState(null);
  const d = useAll({ subjects: '/subjects', overview: '/subject-attendance/overview', all: '/subject-attendance/all' }, CALENDAR, { grades: '/grades', exams: '/exams', assignments: '/assignments' });
  const s = d.subjects?.find((x) => x.id === id);

  if (d.subjects && !s) {
    return <Screen head={<Row><IconButton icon="chevron-left" label="Back" onPress={() => goBack('/subjects')} /></Row>}><EmptyState pose="sorry" title="This subject is gone" text="It was deleted, here or on the web." /></Screen>;
  }
  const a = attendance(d.overview?.subjects?.find((r) => r.id === id));
  const grade = subjectGrade((d.grades || []).filter((g) => g.subjectId === id && g.score != null));
  const due = deadlines(d.exams, d.assignments).filter((x) => x.subjectId === id);
  const times = [...(s?.schedule || [])].sort((x, y) => DAYS.indexOf(x.day) - DAYS.indexOf(y.day) || String(x.start).localeCompare(String(y.start)));
  const markToday = () => {
    const today = withState(classesOnDate(d.subjects, now, d), minutesNow(now)).filter((c) => c.subject.id === id);
    const c = today.find((x) => x.state === 'now') || today.filter((x) => x.state === 'done').pop() || today[0];
    if (!c) { router.push(`/attendance/${id}?mark=1`); return; }
    setSheet({ subjectId: id, name: s.name, date: ymd(now), start: c.startTime, end: c.endTime, room: c.room, status: marksOn(d.all, ymd(now))[id] });
  };

  return (
    <>
      <Screen tab="subjects" data={d} gap={24} head={<TopBar />}>
        {() => (
          <>
            <Clay fill={mix(s.color || t.c.brand, t.c.surface, 0.14)} style={{ padding: 16, gap: 12 }}>
              <View style={{ position: 'absolute', right: 14, top: 74 }}><Flo pose="book" size={80} /></View>
              <Row style={{ justifyContent: 'space-between' }}>
                <IconButton icon="chevron-left" label="Back" onPress={() => goBack('/subjects')} />
                <IconButton icon="pencil" label="Edit subject" onPress={() => router.push(`/subject/edit?id=${id}`)} />
              </Row>
              <View style={{ gap: 4, paddingRight: 88 }}>
                {s.code ? <Txt v="overline">{s.code}</Txt> : null}
                <Txt v="title" style={{ fontSize: 26, lineHeight: 32 }} accessibilityRole="header">{s.name}</Txt>
                <Txt v="bodySm">{s.instructor || 'No teacher added'}</Txt>
              </View>
              <Row style={{ flexWrap: 'wrap', gap: 8 }}>
                {s.isArchived ? <Badge icon="archive">Archived</Badge> : null}
                {s.term ? <Badge>{s.term}</Badge> : null}
                {s.creditHours ? <Badge>{`${s.creditHours} credit${Number(s.creditHours) === 1 ? '' : 's'}`}</Badge> : null}
                {s.targetGrade ? <Badge tone="info" icon="target">{`Target ${s.targetGrade}`}</Badge> : null}
              </Row>
            </Clay>
            <Grid2>
              {a.pct == null ? <Tile center value="No data" valueSize={26} label="Attendance" onPress={() => router.push(`/attendance/${id}`)} />
                : <Tile label="Attendance" onPress={() => router.push(`/attendance/${id}`)} name={`Attendance ${a.pct} percent`} ring={<Ring size={88} stroke={8} value={a.pct}><Txt v="stat" style={{ fontSize: 18, lineHeight: 22 }}>{`${a.pct}%`}</Txt></Ring>} />}
              <Part of={d.late.grades} height={140}><Tile center value={grade?.letter || 'No data'} valueSize={grade ? 36 : 26} label="Grade so far" onPress={() => router.push(`/grades/${id}`)} /></Part>
            </Grid2>
            {times.length && !s.isArchived ? <Button icon="check" onPress={markToday}>Mark attendance</Button> : null}
            <Section title="Class schedule" small>
              <Card pad={4}>
                {times.length ? times.map((x) => <ListRow key={x.id} icon="clock" title={x.day} sub={timeSpan(x.start, x.end)} value={roomText(x.room)} />)
                  : <EmptyState compact pose="timetable" title="No class times set" text="Add days, times and a room" />}
              </Card>
            </Section>
            <Section title="Deadlines" small right={due.length ? <TextLink onPress={() => router.dismissTo('/plan')}>See all</TextLink> : null}>
              <Part of={d.late.exams.loading || d.late.exams.error ? d.late.exams : d.late.assignments}><Card tone={due.length ? 'sage' : 'blush'} pad={4}>
                {due.length ? due.slice(0, 5).map((x) => (
                  <ListRow key={x.key} icon={x.kind === 'exam' ? 'calendar-clock' : 'square-kanban'} title={x.title} sub={nearDay(x.date, now)} right={<Badge tone={soonTone(x.date, now)} icon="clock">{countdownShort(x.date, now)}</Badge>}
                    onPress={() => (x.kind === 'exam' ? router.dismissTo(`/plan?open=${x.key}`) : router.push(`/assignment?id=${x.id}`))} />
                )) : <EmptyState compact pose="calendar" title="No deadlines yet" text="Exams and assignments will show here" />}
              </Card></Part>
            </Section>
          </>
        )}
      </Screen>
      <AttendanceSheet target={sheet} onClose={() => setSheet(null)} />
    </>
  );
}

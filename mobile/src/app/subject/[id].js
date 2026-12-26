import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { subjectGrade } from '@web/features/grades/gpa';
import AttendanceSheet from '@/features/AttendanceSheet';
import { useAll, useNow } from '@/lib/data';
import { countdown, countdownShort, DAYS, minutesNow, nearDay, timeSpan, ymd } from '@/lib/dates';
import { attendance, CALENDAR, classesOnDate, deadlines, marksOn, roomText, soonTone, withState } from '@/lib/study';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge, Card, EmptyState, Flo, ListRow, Row } from '@/ui/bits';
import Button, { IconButton } from '@/ui/Button';
import Folder, { FTxt } from '@/ui/Folder';
import Ring from '@/ui/Ring';
import Screen, { goBack, Grid2, Pairs, Section } from '@/ui/Screen';
import { Part } from '@/ui/Status';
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
    return <Screen logo head={<Row><IconButton icon="chevron-left" label="Back" onPress={() => goBack('/subjects')} /></Row>}><EmptyState pose="sorry" title="This subject is gone" text="It was deleted, here or on the web." /></Screen>;
  }
  const a = attendance(d.overview?.subjects?.find((r) => r.id === id));
  const grade = subjectGrade((d.grades || []).filter((g) => g.subjectId === id && g.score != null));
  const due = deadlines(d.exams, d.assignments).filter((x) => x.subjectId === id);
  const times = [...(s?.schedule || [])].sort((x, y) => DAYS.indexOf(x.day) - DAYS.indexOf(y.day) || String(x.start).localeCompare(String(y.start)));
  const openDue = (x) => (x.kind === 'exam' ? router.dismissTo(`/plan?open=${x.key}`) : router.push(`/assignment?id=${x.id}`));
  const markToday = () => {
    const today = withState(classesOnDate(d.subjects, now, d), minutesNow(now)).filter((c) => c.subject.id === id);
    const c = today.find((x) => x.state === 'now') || today.filter((x) => x.state === 'done').pop() || today[0];
    if (!c) { router.push(`/attendance/${id}?mark=1`); return; }
    setSheet({ subjectId: id, name: s.name, date: ymd(now), start: c.startTime, end: c.endTime, room: c.room, status: marksOn(d.all, ymd(now))[id] });
  };

  return (
    <>
      <Screen logo tab="subjects" data={d} head={(
        <Row style={{ justifyContent: 'space-between' }}>
          <IconButton icon="chevron-left" label="Back" onPress={() => goBack('/subjects')} />
          <IconButton icon="pencil" label="Edit subject" onPress={() => router.push(`/subject/edit?id=${id}`)} />
        </Row>
      )}>
        {() => (
          <>
            <Folder color={s.color} icon="book-open" label={s.code || 'Subject'} row>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Txt v="title" c={t.scheme === 'dark' ? 'ink' : 'paperInk'} style={{ fontSize: 25, lineHeight: 31 }} accessibilityRole="header">{s.name}</Txt>
                <FTxt style={{ fontSize: 13.5, lineHeight: 19 }}>{s.instructor || 'No teacher added'}</FTxt>
                <Row style={{ flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  {s.isArchived ? <Badge icon="archive">Archived</Badge> : null}
                  {s.term ? <Badge>{s.term}</Badge> : null}
                  {s.creditHours ? <Badge>{`${s.creditHours} credit${Number(s.creditHours) === 1 ? '' : 's'}`}</Badge> : null}
                  {s.targetGrade ? <Badge tone="info" icon="target">{`Target ${s.targetGrade}`}</Badge> : null}
                </Row>
              </View>
              <Flo pose="book" size={80} />
            </Folder>
            <Grid2>
              <Folder tone="sage" icon="list-checks" label="Attendance" link="See details" onPress={() => router.push(`/attendance/${id}`)} name={a.pct == null ? 'Attendance, nothing marked yet. See details' : `Attendance ${a.pct} percent. See details`}>
                {a.pct == null ? <FTxt v="mid">Nothing marked yet</FTxt> : <View style={{ alignSelf: 'center' }}><Ring size={84} stroke={8} value={a.pct}><Txt v="stat" c="paperInk" style={{ fontSize: 18, lineHeight: 22, ...(t.scheme === 'dark' ? { color: t.c.ink } : null) }} maxFontSizeMultiplier={1.1}>{`${a.pct}%`}</Txt></Ring></View>}
              </Folder>
              <Part of={d.late.grades} height={170}><Folder icon="award" label="Grade so far" link="See details" onPress={() => router.push(`/grades/${id}`)} name={grade ? `Grade so far ${grade.letter}. See details` : 'No marks yet. See grades'}>
                <FTxt v="huge" style={grade ? { fontSize: 40, lineHeight: 48 } : { fontSize: 24 }}>{grade?.letter || 'No marks'}</FTxt>
                {grade ? <FTxt>{`${Math.round(grade.percent)}% so far`}</FTxt> : null}
              </Folder></Part>
            </Grid2>
            {times.length && !s.isArchived ? <Button icon="check" onPress={markToday}>Mark attendance</Button> : null}
            <Section title="Class schedule">
              <Card pad={4}>
                {times.length ? times.map((x) => <ListRow key={x.id} icon="clock" title={x.day} sub={timeSpan(x.start, x.end)} value={roomText(x.room)} />)
                  : <EmptyState compact pose="timetable" title="No class times set" text="Add days, times and a room" />}
              </Card>
            </Section>
            <Section title="Deadlines" right={due.length ? <TextLink onPress={() => router.dismissTo('/plan')}>See all</TextLink> : null}>
              <Part of={d.late.exams.loading || d.late.exams.error ? d.late.exams : d.late.assignments}>{due.length ? (
                <View style={{ gap: 14 }}>
                  <Pairs>
                    {due.slice(0, 2).map((x, i) => (
                      <Folder key={x.key} tone={i ? 'neutral' : 'coral'} icon={x.kind === 'exam' ? 'graduation-cap' : 'file-text'} label={x.kind === 'exam' ? x.type : 'Assignment'} link={countdown(x.date, now)} onPress={() => openDue(x)} name={`${x.title}, ${countdown(x.date, now)}`}>
                        <FTxt v="mid">{x.title}</FTxt><FTxt>{nearDay(x.date, now)}</FTxt>
                      </Folder>
                    ))}
                  </Pairs>
                  {due.length > 2 ? <Card pad={4}>{due.slice(2, 6).map((x) => <ListRow key={x.key} title={x.title} sub={nearDay(x.date, now)} right={<Badge tone={soonTone(x.date, now)} icon="clock">{countdownShort(x.date, now)}</Badge>} onPress={() => openDue(x)} />)}</Card> : null}
                </View>
              ) : <Card><EmptyState compact pose="calendar" title="No deadlines yet" text="Exams and assignments will show here" /></Card>}</Part>
            </Section>
          </>
        )}
      </Screen>
      <AttendanceSheet target={sheet} onClose={() => setSheet(null)} />
    </>
  );
}

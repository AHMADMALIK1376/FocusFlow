import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useScrollToTop } from 'expo-router';
import AttendanceSheet, { useMark } from '@/features/AttendanceSheet';
import { Assignments, Classes, Routine, YourWeek } from '@/features/home/Cards';
import Folders from '@/features/home/Folders';
import Greeting from '@/features/home/Greeting';
import Skyline from '@/features/home/Skyline';
import StreakCard from '@/features/StreakCard';
import { useAll, useNow } from '@/lib/data';
import { dayName, greeting, minutesNow, MONTHS, timeSpanShort, ymd } from '@/lib/dates';
import { attendanceBySubject } from '@/lib/home';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { CALENDAR, classesOnDate, dayOff, isCurrent, marksOn, nextExam, roomText, studyStreak, targetGpa, unanswered, withState } from '@/lib/study';
import { useReminders } from '@/lib/useReminders';
import { Card, EmptyState, Flo, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import Fab from '@/ui/Fab';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen from '@/ui/Screen';
import { Part } from '@/ui/Status';
import Txt from '@/ui/Txt';

function JustEnded({ c, date, onMore }) {
  const { run, busy, error } = useMark();
  const mark = (status) => () => run({ subjectId: c.subject.id, date, status });
  return (
    <Card tone="coral">
      <Txt v="head" c="onBrand" accessibilityRole="header">Did you attend?</Txt>
      <Txt v="bodySm" c="onBrand" style={{ marginTop: 4 }}>{[`${c.subject.name} just ended. ${timeSpanShort(c.startTime, c.endTime)}`, roomText(c.room)].filter(Boolean).join(', ')}</Txt>
      <Row style={{ gap: 12, marginTop: 14 }}>
        <Button kind="soft" size="md" tight icon="circle-check" style={{ flex: 1 }} onPress={mark('Present')} busy={busy}>Attended</Button>
        <Button kind="neu" size="md" tight icon="x" style={{ flex: 1 }} onPress={mark('Absent')} disabled={busy}>Missed</Button>
      </Row>
      <Press label="Late or excused? More options" onPress={onMore} style={{ minHeight: 44, marginTop: 4, marginBottom: -8, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="label" c="onBrand" style={{ textDecorationLine: 'underline' }}>Late or excused? More options</Txt>
      </Press>
      {error ? <Txt v="label" c="onBrand">{error}</Txt> : null}
    </Card>
  );
}

export default function Today() {
  const now = useNow();
  const scroll = useRef(null);
  useScrollToTop(scroll);
  const { user } = useSession();
  const { prefs } = usePrefs();
  const reminders = useReminders();
  const [sheet, setSheet] = useState(null);
  const d = useAll({ subjects: '/subjects', attendance: '/subject-attendance/all' }, CALENDAR, { exams: '/exams', gpa: '/grades/gpa', routines: '/routines', assignments: '/assignments', focus: '/focus/sessions' });

  const date = ymd(now);
  const nowMin = minutesNow(now);
  const day = dayName(now);
  const classes = withState(classesOnDate(d.subjects, now, d), nowMin);
  const marks = marksOn(d.attendance, date);
  const left = classes.filter((c) => c.state !== 'done').length;
  const current = classes.find((c) => c.state === 'now');
  const asked = unanswered(classes, marks);
  const streak = studyStreak(d.focus, now);
  const exam = nextExam(d.exams, now);
  const hasSubjects = (d.subjects || []).some(isCurrent);
  const name = (prefs.profile.displayName || user?.fullName || '').trim().split(/\s+/)[0];
  const known = Boolean(d.subjects);

  const today = `${day}, ${MONTHS[now.getMonth()]} ${now.getDate()}`;
  const sub = !known ? today : !hasSubjects ? "Let's set up your semester" : [today, !classes.length ? dayOff(d, date) || 'No classes today' : left ? `${left} class${left === 1 ? '' : 'es'} left` : 'Classes finished'].join('\n');

  return (
    <>
      <Screen logo ref={scroll} tabs data={d} head={<Greeting hello={known && !hasSubjects ? 'Welcome' : greeting(now)} name={name} sub={sub} />}>
        {() => (!hasSubjects ? (
          <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: 32 }}>
            <Card>
              <EmptyState pose="timetable" title="No subjects yet" text="Import your timetable from a screenshot, or add courses one by one" />
              <Button icon="scan-line" onPress={() => router.push('/scan')}>Scan timetable</Button>
              <Row style={{ justifyContent: 'center', gap: 6, paddingTop: 12, paddingBottom: 4 }}>
                <Txt v="caption" c="muted">Or tap</Txt><Icon name="plus" size={14} c="muted" /><Txt v="caption" c="muted">to add a course</Txt>
              </Row>
            </Card>
          </View>
        ) : (
          <>
            {reminders.supported && reminders.known && !reminders.on ? (
              <Card tone="blush" pad={12} onPress={() => router.push('/settings/reminders')} label="Reminders are off. Turn on">
                <Row style={{ gap: 12 }}>
                  <Icon name="bell" />
                  <View style={{ flex: 1 }}><Txt v="label">Reminders are off</Txt><Txt v="caption">Get a nudge before each class</Txt></View>
                  <Txt v="label" style={{ textDecorationLine: 'underline' }}>Turn on</Txt><Icon name="chevron-right" size={18} />
                </Row>
              </Card>
            ) : null}
            {asked ? <JustEnded key={`${asked.slot.id}${asked.start}${date}`} c={asked} date={date} onMore={() => setSheet({ subjectId: asked.subject.id, name: asked.subject.name, date, start: asked.startTime, end: asked.endTime, room: asked.room })} /> : null}
            {!current && !asked && (!classes.length || !left) ? (
              <Card tone="sage" pad={20}>
                <Row style={{ gap: 16 }}>
                  <Flo pose={classes.length ? 'love' : 'happy'} size={72} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Txt v="card" style={{ fontSize: 22, lineHeight: 28 }}>{classes.length ? `All ${classes.length} done for today` : 'No classes today'}</Txt>
                    {classes.length ? <Row style={{ gap: 6 }}><Icon name="circle-check" size={16} /><Txt v="bodySm">You're all clear</Txt></Row> : <Txt v="bodySm">{dayOff(d, date) ? `${dayOff(d, date)}. Your day is yours.` : 'Nothing scheduled. Your day is yours.'}</Txt>}
                  </View>
                </Row>
              </Card>
            ) : null}

            <Folders now={now} classes={classes} attendance={attendanceBySubject(d.attendance, d.subjects)} gpa={d.gpa} target={targetGpa(prefs.profile)} exam={exam} waiting={{ gpa: d.late.gpa.loading, exams: d.late.exams.loading }} />
            <Skyline days={d.attendance} now={now} />
            <Classes classes={classes} marks={marks} now={now} note={dayOff(d, date)} />
            {d.late.routines.error ? null : <Part of={d.late.routines} height={260}><Routine routines={d.routines} now={now} /></Part>}
            <YourWeek subjects={d.subjects} now={now} />
            {d.late.assignments.error ? null : <Part of={d.late.assignments} height={150}><Assignments assignments={d.assignments} now={now} /></Part>}
            {d.late.focus.error ? null : <Part of={d.late.focus} height={190}><StreakCard streak={streak} now={now} onPress={() => router.push('/habits')} onStart={() => router.push('/focus')} /></Part>}
          </>
        ))}
      </Screen>
      <Fab />
      <AttendanceSheet target={sheet} onClose={() => setSheet(null)} />
    </>
  );
}

import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useScrollToTop } from 'expo-router';
import { fmt12 } from '@web/features/schedule/todayClasses';
import AttendanceSheet, { useMark } from '@/features/AttendanceSheet';
import StreakCard, { daysText } from '@/features/StreakCard';
import { useAll, useNow } from '@/lib/data';
import { countdown, dayName, greeting, minutesNow, timeSpanShort, ymd } from '@/lib/dates';
import { useReminders } from '@/lib/useReminders';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { CALENDAR, classesOnDate, dayOff, GPA_MAX, gpaText, isCurrent, itemTitle, marksOn, minutesText, nextExam, roomText, STATUS, studyStreak, targetGpa, unanswered, withState } from '@/lib/study';
import { alpha } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge, Card, Dot, EmptyState, Flo, Lines, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import Fab from '@/ui/Fab';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Ring from '@/ui/Ring';
import Screen, { Grid2, ScreenTitle, Section } from '@/ui/Screen';
import { Part } from '@/ui/Status';
import Tile from '@/ui/Tile';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

const FloDisc = ({ pose }) => (
  <Clay fill="surface" shadow="neuSm" radius={28} style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}><Flo pose={pose} size={44} /></Clay>
);

function OnNow({ c, nowMin }) {
  const t = useTheme();
  const part = Math.min(100, Math.max(2, ((nowMin - c.start) / (c.end - c.start)) * 100));
  return (
    <Card tone="coral" pad={20} onPress={() => router.push(`/subject/${c.subject.id}`)} label={`On now: ${c.subject.name}, ${c.end - nowMin} minutes left`}>
      <Row style={{ justifyContent: 'space-between', gap: 12 }}>
        <Txt v="overline" c="onBrand" style={{ textTransform: 'uppercase' }}>On now</Txt>
        <Clay fill="surface" shadow="neuSm" radius={99} style={{ paddingHorizontal: 12, paddingVertical: 4 }}>
          <Row style={{ gap: 6 }}><Icon name="hourglass" size={16} /><Txt v="label">{`${minutesText(c.end - nowMin)} left`}</Txt></Row>
        </Clay>
      </Row>
      <Row style={{ justifyContent: 'space-between', gap: 8, marginTop: 8 }}>
        <Txt v="card" c="onBrand" style={{ fontSize: 22, lineHeight: 28, flex: 1 }}>{c.subject.name}</Txt>
        <Icon name="chevron-right" c="onBrand" />
      </Row>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', gap: 8 }}>
        <Row style={{ gap: 6 }}>{c.room ? <><Icon name="pin" size={16} c="onBrand" /><Txt v="bodySm" c="onBrand">{roomText(c.room)}</Txt></> : null}</Row>
        <FloDisc pose="book" />
      </Row>
      <View style={{ height: 8, marginTop: 14, borderRadius: 99, backgroundColor: alpha(t.c.onBrand, 0.18), overflow: 'hidden' }}>
        <View style={{ width: `${part}%`, height: '100%', borderRadius: 99, backgroundColor: t.c.surface }} />
      </View>
      <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
        <Txt v="caption" c="onBrand" style={{ fontFamily: 'Nunito_700Bold' }}>{fmt12(c.startTime)}</Txt>
        <Txt v="caption" c="onBrand" style={{ fontFamily: 'Nunito_700Bold' }}>{fmt12(c.endTime)}</Txt>
      </Row>
    </Card>
  );
}

function JustEnded({ c, date, onMore }) {
  const { run, busy, error } = useMark();
  const mark = (status) => () => run({ subjectId: c.subject.id, date, status });
  return (
    <Card tone="coral" pad={20}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt v="overline" c="onBrand" style={{ textTransform: 'uppercase' }}>Just ended</Txt>
          <Txt v="card" c="onBrand" style={{ fontSize: 22, lineHeight: 28 }}>Did you attend?</Txt>
          <Txt v="bodySm" c="onBrand">{[c.subject.name, timeSpanShort(c.startTime, c.endTime), roomText(c.room)].filter(Boolean).join(', ')}</Txt>
        </View>
        <FloDisc pose="thinking" />
      </Row>
      <Row style={{ gap: 12, marginTop: 16 }}>
        <Button kind="soft" size="md" tight icon="circle-check" style={{ flex: 1 }} onPress={mark('Present')} busy={busy}>Attended</Button>
        <Button kind="neu" size="md" tight icon="x" style={{ flex: 1 }} onPress={mark('Absent')} disabled={busy}>Missed</Button>
      </Row>
      <Press label="Late or excused? More options" onPress={onMore} style={{ minHeight: 48, marginTop: 4, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="label" c="onBrand" style={{ textDecorationLine: 'underline' }}>Late or excused? More options</Txt>
      </Press>
      {error ? <Txt v="label" c="onBrand">{error}</Txt> : null}
    </Card>
  );
}

function ClassRow({ c, mark }) {
  const t = useTheme();
  const done = c.state === 'done';
  const now = c.state === 'now';
  const time = (s) => fmt12(s).slice(0, -3);
  const status = STATUS[mark];
  return (
    <Press onPress={() => router.push(`/subject/${c.subject.id}`)} label={`${c.subject.name}, ${fmt12(c.startTime)}, ${done ? 'done' : now ? 'on now' : 'coming up'}`} scale={0.985}>
      <View style={[{ borderRadius: 20 }, now && { backgroundColor: t.c.surface2, boxShadow: t.shadow.neuInset }]}>
        <Row style={{ gap: 12, minHeight: 56, paddingVertical: 10, paddingHorizontal: 6 }}>
          <View style={{ width: 48 }}>
            <Txt v="label" c={done ? 'muted' : 'ink'} maxFontSizeMultiplier={1.15}>{time(c.startTime)}</Txt>
            <Txt v="caption" c="muted" maxFontSizeMultiplier={1.15}>{time(c.endTime)}</Txt>
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <Row style={{ gap: 8 }}><Dot color={c.subject.color} /><Txt v="label" c={done ? 'muted' : 'ink'} style={{ fontSize: 15, flex: 1 }}>{c.subject.name}</Txt></Row>
            <Row style={{ gap: 8, flexWrap: 'wrap' }}>
              {done ? <Badge tone={status?.tone || 'success'} icon={status?.icon || 'check'}>{status?.label || 'Done'}</Badge> : null}
              {now ? <Badge tone="brand" icon="clock">On now</Badge> : null}
              {c.state === 'next' ? <Badge>Next</Badge> : null}
              {c.room ? <Txt v="caption" c="muted">{roomText(c.room)}</Txt> : null}
            </Row>
          </View>
          <Icon name="chevron-right" size={18} c="muted" />
        </Row>
      </View>
    </Press>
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
  const d = useAll({ subjects: '/subjects', attendance: '/subject-attendance/all' }, CALENDAR, { exams: '/exams', gpa: '/grades/gpa', focus: '/focus/sessions' });

  const date = ymd(now);
  const nowMin = minutesNow(now);
  const day = dayName(now);
  const classes = withState(classesOnDate(d.subjects, now, d), nowMin);
  const marks = marksOn(d.attendance, date);
  const done = classes.filter((c) => c.state === 'done').length;
  const left = classes.length - done;
  const current = classes.find((c) => c.state === 'now');
  const next = classes.find((c) => c.state === 'next');
  const asked = unanswered(classes, marks);
  const streak = studyStreak(d.focus, now);
  const exam = nextExam(d.exams, now);
  const hasSubjects = (d.subjects || []).some(isCurrent);
  const target = targetGpa(prefs.profile);
  const name = (prefs.profile.displayName || user?.fullName || '').trim().split(/\s+/)[0];
  const known = Boolean(d.subjects);

  const head = (
    <View style={{ gap: 16 }}>
      <TopBar menu />
      <ScreenTitle
        title={known && !hasSubjects ? `Welcome${name ? `, ${name}` : ''}` : `${greeting(now)}${name ? `, ${name}` : ''}`}
        sub={!known ? day : !hasSubjects ? "Let's set up your semester" : !classes.length ? day : left ? `${day}, ${left} class${left === 1 ? '' : 'es'} left` : `${day}, classes finished`}
      />
    </View>
  );

  return (
    <>
      <Screen ref={scroll} tabs data={d} head={head} gap={24}>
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
            {current && !asked ? <OnNow c={current} nowMin={nowMin} /> : null}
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

            <View style={{ gap: 12 }}>
              <Grid2>
                <Part of={d.late.gpa} height={156}><Tile fill="snapBlush" center onPress={() => router.push('/grades')} label="CGPA" sub={target ? `Target ${gpaText(target)}` : 'See your grades'}
                  ring={<Ring size={88} stroke={8} value={((d.gpa?.cgpa || 0) / GPA_MAX) * 100} label={d.gpa?.cgpa == null ? 'No CGPA yet' : `CGPA ${gpaText(d.gpa.cgpa)} of 4.0`}><Txt v="stat" style={{ fontSize: 18, lineHeight: 22 }}>{gpaText(d.gpa?.cgpa) || '--'}</Txt></Ring>} /></Part>
                <Part of={d.late.exams} height={156}><Tile icon="calendar-clock" value={exam ? countdown(exam.date, now) : 'None'} label="Next exam" sub={exam ? itemTitle(exam) : 'Nothing coming up'} onPress={() => router.navigate(exam ? `/plan?open=${exam.key}` : '/plan')} /></Part>
              </Grid2>
              <Grid2>
                <Part of={d.late.focus} height={136}><Tile icon="flame" value={daysText(streak.current)} label="Study streak" sub={streak.best ? `Best ${daysText(streak.best)}` : 'Fresh start today'} onPress={() => router.navigate('/progress')} /></Part>
                <Tile fill="sage" icon="calendar-days" value={classes.length ? `${classes.length} class${classes.length === 1 ? '' : 'es'}` : 'Free day'} label="Classes today"
                  sub={!classes.length ? 'See your week' : next ? `Next at ${fmt12(next.startTime)}` : left ? 'Last one now' : 'All done'} onPress={() => router.navigate('/plan?view=week')} />
              </Grid2>
            </View>

            {classes.length ? (
              <Section title="Today" right={<Txt v="caption" c="muted" style={{ fontFamily: 'Nunito_700Bold' }}>{`${done} of ${classes.length} done`}</Txt>}>
                <Card pad={10}><Lines>{classes.map((c) => <ClassRow key={`${c.slot.id}${c.start}`} c={c} mark={marks[c.subject.id]} />)}</Lines></Card>
              </Section>
            ) : null}
            {d.late.focus.error ? null : <Part of={d.late.focus} height={190}><StreakCard streak={streak} now={now} onPress={() => router.push('/habits')} onStart={() => router.push('/focus')} /></Part>}
          </>
        ))}
      </Screen>
      <Fab />
      <AttendanceSheet target={sheet} onClose={() => setSheet(null)} />
    </>
  );
}

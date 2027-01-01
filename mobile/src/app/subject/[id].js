import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { subjectGrade } from '@web/features/grades/gpa';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { assignmentStats, nextClassDate } from '@web/features/subjects/subjectHub';
import AttendanceCard from '@/features/subjects/AttendanceCard';
import { AssignmentsCard, daysLeft, ExamsFolder, FlashcardsFolder, GradesFolder, ScheduleCard } from '@/features/subjects/SubjectCards';
import { del } from '@/lib/api';
import { useAction, useAll, useNow } from '@/lib/data';
import { DAYS, dayName, parseYmd, SHORT, ymd } from '@/lib/dates';
import { afterChange } from '@/lib/save';
import { attendance, CALENDAR, classesOnDate, nextClassOf } from '@/lib/study';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { EmptyState, Flo, Row } from '@/ui/bits';
import { RoundButton } from '@/ui/Button';
import Folder, { FTxt } from '@/ui/Folder';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen, { goBack, Pairs } from '@/ui/Screen';
import { ConfirmDelete } from '@/ui/Sheet';
import { Part } from '@/ui/Status';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

const Back = () => <Press onPress={() => goBack('/subjects')} label="Back to subjects" hitSlop={12} style={{ alignSelf: 'flex-start' }}><Row style={{ gap: 7, minHeight: 32 }}><Icon name="arrow-left" size={19} c="muted" /><Txt v="label" c="muted" style={{ fontSize: 15 }}>Subjects</Txt></Row></Press>;

function Pill({ icon, c = 'ink', iconColour, children }) {
  const t = useTheme();
  return <Row style={{ gap: 6, maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 18, backgroundColor: t.c.surface }}><Icon name={icon} size={15} c={iconColour || c} /><Txt v="caption" c={c} style={{ flexShrink: 1, fontFamily: FONT.bold }}>{children}</Txt></Row>;
}

// One number in a small folder.
const Stat = ({ tone, label, value, sub }) => { const t = useTheme(); return <Folder tone={tone} label={label}><Txt v="stat" c={t.folder[tone].accent} style={{ fontSize: value.length > 7 ? 19 : 26, lineHeight: 32 }}>{value}</Txt><FTxt style={{ fontFamily: FONT.bold }}>{sub}</FTxt></Folder>; };

// The day of the next class: today only while it is still to come.
function nextDate(s, now, calendar) {
  const next = nextClassOf(s, now, calendar);
  if (!next || next.now) return null;
  for (let i = next.today ? 0 : 1; i < 8; i += 1) {
    const iso = nextClassDate({ inDays: i }, now);
    if (dayName(parseYmd(iso)) === next.day && classesOnDate([{ ...s, isArchived: false }], parseYmd(iso), calendar).length) return iso;
  }
  return null;
}

export default function Subject() {
  const { id } = useLocalSearchParams();
  const t = useTheme();
  const now = useNow();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  const d = useAll({ subjects: '/subjects', one: `/subject-attendance/subjects/${id}` }, CALENDAR, { assignments: '/assignments', grades: '/grades', exams: '/exams', decks: '/flashcards/decks' });
  const s = d.subjects?.find((x) => x.id === id);
  const remove = useAction(async () => { await del(`/subjects/${id}`); setDeleting(false); await afterChange(); toast('Subject deleted'); router.dismissTo('/subjects'); });

  if (d.subjects && !s) return <Screen logo tab="subjects" head={<Back />}><EmptyState pose="sorry" title="This subject is gone" text="It was deleted, here or on the web." /></Screen>;
  const mine = (list) => (list || []).filter((x) => x.subjectId === id);
  const a = attendance(d.one?.summary);
  const work = mine(d.assignments);
  const done = assignmentStats(work, ymd(now));
  const grades = mine(d.grades);
  const grade = subjectGrade(grades.filter((g) => g.score != null));
  const exams = mine(d.exams);
  const exam = exams.filter((x) => !x.isDone && x.date >= ymd(now)).sort((x, y) => x.date.localeCompare(y.date))[0];

  return (
    <Screen logo tab="subjects" data={d} head={<Back />}>
      {() => {
        const next = nextClassOf(s, now, d);
        const coming = nextDate(s, now, d);
        const credits = Number(s.creditHours) || 0;
        const hours = `${credits} credit hour${credits === 1 ? '' : 's'}`;
        const times = [...(s.schedule || [])].sort((x, y) => DAYS.indexOf(x.day) - DAYS.indexOf(y.day) || String(x.start).localeCompare(String(y.start)));
        const colour = s.color || t.c.brand;
        return (
          <>
            <Folder big color={colour} icon="graduation-cap" label={s.code || 'Subject'} lead={<Row style={{ gap: 4 }}>{Array.from({ length: Math.min(5, credits) }, (_, i) => <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colour }} />)}</Row>} badge={s.term || hours} style={{ gap: 9, paddingTop: 16 }}>
              <Row style={{ gap: 9, alignItems: 'flex-start' }}>
                <Txt v="title" style={{ flex: 1, fontSize: 25, lineHeight: 31 }} accessibilityRole="header">{s.name}</Txt>
                <RoundButton icon="pencil" label="Edit subject" onPress={() => router.push(`/subject/edit?id=${id}`)} />
                <RoundButton icon="trash-2" label="Delete subject" onPress={() => setDeleting(true)} />
              </Row>
              <Row style={{ gap: 8, alignItems: 'flex-end' }}>
                <View style={{ flex: 1, minWidth: 0, gap: 9 }}>
                  <FTxt style={{ fontSize: 13, lineHeight: 19, fontFamily: FONT.bold }}>{`${s.instructor || 'Teacher not set'} · ${hours}`}</FTxt>
                  <Row style={{ flexWrap: 'wrap', gap: 7 }}>
                    {s.isArchived ? <Pill icon="archive">Archived</Pill> : next ? <Pill icon="clock" iconColour={colour}>{next.now ? 'On now' : ['Next class ' + (next.today ? 'today' : SHORT[next.day]), fmt12(next.start), next.room].filter(Boolean).join(' · ')}</Pill> : null}
                    {a.pct == null ? null : a.below ? <Pill icon="triangle-alert" c="focusInk">Attendance at risk</Pill> : <Pill icon="check" c="successInk">On track</Pill>}
                    {s.targetGrade ? <Pill icon="target" c="infoInk">{`Target ${s.targetGrade}`}</Pill> : null}
                  </Row>
                </View>
                <Flo pose="book" size={78} />
              </Row>
            </Folder>
            <Pairs>
              <Stat tone={a.below ? 'coral' : 'sage'} label="Attendance" value={a.pct == null ? '--' : `${a.pct}%`} sub={a.held ? `${a.attended} of ${a.held} classes` : 'Not marked yet'} />
              <Part of={d.late.assignments}><Stat tone="coral" label="Assignments" value={done.total ? `${done.done}/${done.total}` : '--'} sub={!done.total ? 'None yet' : done.overdue ? `${done.overdue} overdue` : done.done === done.total ? 'All submitted' : `${done.total - done.done} to go`} /></Part>
              <Part of={d.late.grades}><Stat tone="sun" label="Grade" value={grade?.letter || '--'} sub={grade ? `${grade.percent}% so far` : 'No scores yet'} /></Part>
              <Part of={d.late.exams}><Stat tone="info" label="Next exam" value={exam ? daysLeft(exam, now) : 'None'} sub={exam ? exam.title : 'Nothing coming up'} /></Part>
            </Pairs>
            <AttendanceCard subject={s} one={d.one} nextDate={coming} now={now} />
            <Part of={d.late.assignments}><AssignmentsCard subjectId={id} list={work} now={now} /></Part>
            <ScheduleCard subject={s} times={times} nextDay={coming ? dayName(parseYmd(coming)) : null} />
            <Part of={d.late.grades}><GradesFolder subjectId={id} list={grades} /></Part>
            <Part of={d.late.exams}><ExamsFolder subjectId={id} list={exams} now={now} /></Part>
            <Part of={d.late.decks}><FlashcardsFolder subjectId={id} list={mine(d.decks)} /></Part>
            <ConfirmDelete open={deleting} onClose={() => setDeleting(false)} title={`Delete ${s.name}?`} text="Its classes, grades and attendance go with it. This cannot be undone." onConfirm={() => remove.run()} busy={remove.busy} error={remove.error} />
          </>
        );
      }}
    </Screen>
  );
}

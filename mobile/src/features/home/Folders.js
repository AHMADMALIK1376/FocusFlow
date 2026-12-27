import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { countdown, timeSpanShort } from '@/lib/dates';
import { gpaText, itemTitle, roomText } from '@/lib/study';
import { Skeleton } from '@/ui/bits';
import Folder, { FTxt } from '@/ui/Folder';
import { Grid2 } from '@/ui/Screen';

const TURN_MS = 5000;
// Steps through a list while the home page is open.
function useTurn(length) {
  const [i, setI] = useState(0);
  useFocusEffect(useCallback(() => {
    if (length < 2) return undefined;
    const timer = setInterval(() => setI((n) => n + 1), TURN_MS);
    return () => clearInterval(timer);
  }, [length]));
  return length ? i % length : 0;
}

// Keeps the room the longest text needs, so the page does not jump when the next one is shorter.
function Steady({ longest, children }) {
  const [height, setHeight] = useState(0);
  return (
    <View style={{ minHeight: height }}>
      <View style={{ position: 'absolute', left: 0, right: 0, opacity: 0 }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>{longest}</View>
      {children}
    </View>
  );
}
const longestOf = (list, text) => list.reduce((a, b) => (text(b).length > text(a).length ? b : a), list[0]);
const Wait = () => <View style={{ gap: 8 }}><Skeleton width="60%" height={24} radius={8} /><Skeleton height={14} radius={6} /></View>;

// list: [{ id, name, pct }] of the subjects with attendance.
function AttendanceFolder({ list }) {
  const i = useTurn(list.length);
  const s = list[i];
  return (
    <Folder tone="brand" icon="chart-column" label="Attendance" badge={list.length > 1 ? `${i + 1}/${list.length}` : null} link="See details" onPress={() => router.push('/attendance')} name={s ? `Attendance: ${s.name}, ${s.pct}%. See details` : 'Attendance. See details'}>
      <FTxt v="big">{s ? `${s.pct}%` : '--'}</FTxt>
      {s ? <Steady longest={<FTxt>{longestOf(list, (x) => x.name).name}</FTxt>}><FTxt>{s.name}</FTxt></Steady> : <FTxt>Nothing marked yet</FTxt>}
    </Folder>
  );
}

function ClassFolder({ classes }) {
  const ahead = classes.filter((c) => c.state !== 'done');
  const i = useTurn(ahead.length);
  const c = ahead[i];
  const text = (x) => <View style={{ gap: 2 }}><FTxt v="mid">{x.subject.name}</FTxt><FTxt>{[timeSpanShort(x.startTime, x.endTime), roomText(x.room)].filter(Boolean).join('\n')}</FTxt></View>;
  const tag = !c ? null : c.state === 'now' ? 'Now' : c.state === 'next' ? 'Next' : 'Later';
  return (
    <Folder tone="sage" icon="school" label="Class" badge={tag} link="View classes" onPress={() => router.navigate('/plan?view=week')} name={c ? `${tag}: ${c.subject.name}, ${fmt12(c.startTime)}. View classes` : 'Classes today. View classes'}>
      {c ? <Steady longest={text(longestOf(ahead, (x) => x.subject.name))}>{text(c)}</Steady>
        : <><FTxt v="mid">{classes.length ? 'All done' : 'Free day'}</FTxt><FTxt>{classes.length ? `${classes.length} ${classes.length === 1 ? 'class' : 'classes'} today` : 'No classes today'}</FTxt></>}
    </Folder>
  );
}

function CgpaFolder({ gpa, waiting, target }) {
  const cgpa = gpaText(gpa?.cgpa);
  return (
    <Folder icon="award" label="CGPA" link="See details" onPress={() => router.push('/grades')} name={cgpa ? `CGPA ${cgpa}. See details` : 'CGPA. See details'}>
      {waiting ? <Wait /> : <><FTxt v="big">{cgpa || '--'}</FTxt><FTxt>{target ? `Target ${gpaText(target)}` : cgpa ? 'of 4.0' : 'Add marks to see it'}</FTxt></>}
    </Folder>
  );
}

function ExamFolder({ exam, waiting, now }) {
  const left = exam ? countdown(exam.date, now) : '';
  return (
    <Folder tone="coral" icon="calendar-clock" label="Next exam" link={exam ? 'Open' : 'See all'} onPress={() => router.navigate(exam ? `/plan?open=${exam.key}` : '/plan?view=deadlines')} name={exam ? `Next exam: ${itemTitle(exam)}, ${left}. Open` : 'Next exam: none'}>
      {waiting ? <Wait /> : <><FTxt v="mid">{exam ? left : 'All clear'}</FTxt><FTxt>{exam ? itemTitle(exam) : 'Nothing coming up'}</FTxt></>}
    </Folder>
  );
}

// Two folders beside each other, in two rows of the same height.
export default function Folders({ attendance, classes, gpa, target, exam, waiting, now }) {
  return (
    <View style={{ gap: 14 }}>
      <Grid2><AttendanceFolder list={attendance} /><ClassFolder classes={classes} /></Grid2>
      <Grid2><CgpaFolder gpa={gpa} target={target} waiting={waiting.gpa} /><ExamFolder exam={exam} waiting={waiting.exams} now={now} /></Grid2>
    </View>
  );
}

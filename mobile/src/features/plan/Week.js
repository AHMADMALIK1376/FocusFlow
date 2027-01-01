import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { dayName, DAYS, SHORT, timeSpanShort } from '@/lib/dates';
import { classesOn, roomText } from '@/lib/study';
import { alpha, mix } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { EmptyState, Pill, Row } from '@/ui/bits';
import Press from '@/ui/Press';
import Txt from '@/ui/Txt';
import Empty from './Empty';

const MIN_HOUR = 64;

// Classes that overlap sit side by side: each gets a lane and the number of lanes in its group.
export function withLanes(classes) {
  const out = [];
  let group = [];
  let groupEnd = -1;
  const close = () => { const lanes = Math.max(0, ...group.map((c) => c.lane + 1)); group.forEach((c) => out.push({ ...c, lanes })); group = []; };
  for (const c of classes) {
    if (c.start >= groupEnd) { close(); groupEnd = -1; }
    let lane = 0;
    while (group.some((g) => g.lane === lane && g.end > c.start)) lane += 1;
    group.push({ ...c, lane });
    groupEnd = Math.max(groupEnd, c.end);
  }
  close();
  return out;
}

export default function Week({ subjects, now }) {
  const t = useTheme();
  const today = dayName(now);
  const used = DAYS.filter((d) => classesOn(subjects, d).length);
  const days = DAYS.filter((d, i) => i < 5 || used.includes(d) || (i === 5 && !used.includes('Sunday')));
  const [day, setDay] = useState(days.includes(today) ? today : 'Monday');
  const [tall, setTall] = useState({});
  const classes = withLanes(classesOn(subjects, day));
  const from = Math.min(8, ...classes.map((c) => Math.floor(c.start / 60)));
  const to = Math.max(16, ...classes.map((c) => Math.ceil(c.end / 60)));
  // An hour grows until the longest name fits in its own block, so nothing is cut off.
  const idOf = (c) => `${day}${c.slot.id || `${c.subject.id}${c.start}`}`;
  const HOUR = Math.max(MIN_HOUR, ...classes.map((c) => (((tall[idOf(c)] || 0) + 20) / Math.max(15, c.end - c.start)) * 60));
  const pills = <Row style={{ gap: 6 }}>{days.map((d) => <Pill key={d} flex active={d === day} label={d} onPress={() => setDay(d)}>{SHORT[d]}</Pill>)}</Row>;
  if (!used.length) return <>{pills}<Empty pose="timetable" title="No class times yet" text="Scan your timetable and your week fills in" scan="Scan timetable" kind="timetable" /></>;
  if (!classes.length) return <>{pills}<EmptyState pose="happy" title={`No classes on ${day}`} text="Nothing scheduled. Your day is yours." /></>;

  const nowTop = ((now.getHours() * 60 + now.getMinutes()) / 60 - from) * HOUR;
  return (
    <>
      {pills}
      <View style={{ height: (to - from) * HOUR + 16, marginLeft: 56, marginTop: 8 }}>
        {Array.from({ length: to - from + 1 }, (_, i) => (
          <View key={i} style={{ position: 'absolute', left: -56, right: 0, top: i * HOUR, height: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: alpha(t.c.muted, 0.3) }}>
            <View style={{ position: 'absolute', left: 0, top: -9, width: 50, backgroundColor: t.c.canvas }}><Txt v="caption" c="muted" style={{ fontFamily: 'Poppins_600SemiBold' }} maxFontSizeMultiplier={1.1}>{`${(from + i) % 12 || 12} ${(from + i) % 24 >= 12 ? 'PM' : 'AM'}`}</Txt></View>
          </View>
        ))}
        {day === today && nowTop > 0 && nowTop < (to - from) * HOUR ? <View pointerEvents="none" style={{ position: 'absolute', left: -6, right: 0, top: nowTop, height: 2, backgroundColor: t.c.brand }}><View style={{ position: 'absolute', left: 0, top: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: t.c.brand }} /></View> : null}
        {classes.map((c) => (
          <Press key={c.slot.id || `${c.subject.id}${c.start}`} onPress={() => router.push(`/subject/${c.subject.id}`)} label={`${c.subject.name}, ${timeSpanShort(c.startTime, c.endTime)}, ${roomText(c.room)}`} scale={0.985}
            style={{ position: 'absolute', top: (c.start / 60 - from) * HOUR + 2, height: Math.max(40, ((c.end - c.start) / 60) * HOUR - 4), left: `${(c.lane / c.lanes) * 100}%`, width: `${100 / c.lanes - (c.lanes > 1 ? 1 : 0)}%` }}>
            <View style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, borderLeftWidth: 5, borderLeftColor: c.subject.color || t.c.brand, backgroundColor: mix(c.subject.color || t.c.brand, t.c.surface, 0.14), boxShadow: `0 8px 16px -8px ${alpha(t.c.shadowColor, 0.4)}`, overflow: 'hidden' }}>
              <View style={{ gap: 2 }} onLayout={(e) => { const h = Math.ceil(e.nativeEvent.layout.height); setTall((o) => (o[idOf(c)] === h ? o : { ...o, [idOf(c)]: h })); }}>
                <Txt v="label" style={{ fontSize: 15 }}>{c.subject.name}</Txt>
                <Txt v="caption">{[timeSpanShort(c.startTime, c.endTime), roomText(c.room)].filter(Boolean).join(' · ')}</Txt>
              </View>
            </View>
          </Press>
        ))}
      </View>
    </>
  );
}

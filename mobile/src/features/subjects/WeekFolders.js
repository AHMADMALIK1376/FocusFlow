import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { DAY_SHORT, subjectSymbol } from '@web/components/subjects/subjectInfo';
import { subjectPalette } from '@web/components/subjects/subjectPalette';
import { fmtRange } from '@web/features/schedule/todayClasses';
import { isLabSubject } from '@web/features/subjects/subjectStats';
import { gapLabel, weekPlan } from '@web/features/subjects/weekPlan';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Dashes, Row } from '@/ui/bits';
import Folder, { FTxt } from '@/ui/Folder';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Txt from '@/ui/Txt';

function ClassCard({ item }) {
  const t = useTheme();
  const { subject: s, slot, isNow } = item;
  const k = subjectPalette(s.color);
  const lab = isLabSubject(s);
  const line = [fmtRange(slot.start, slot.end), slot.room].filter(Boolean).join(' · ');
  return (
    <Press onPress={() => router.push(`/subject/${s.id}`)} label={`${s.name}, ${line}${isNow ? ', on now' : ''}`} scale={0.985}>
      <View style={{ paddingHorizontal: 13, paddingVertical: 11, borderRadius: 20, backgroundColor: k.cardBg, borderWidth: 2, borderStyle: isNow || !lab ? 'solid' : 'dashed', borderColor: isNow ? t.c.brand : lab ? k.mid : k.cardBg, gap: 3 }}>
        <Row style={{ gap: 8 }}>
          <Txt v="card" c={k.deep} style={{ flex: 1, fontSize: 16.5, lineHeight: 21 }}>{subjectSymbol(s)}</Txt>
          <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 99, backgroundColor: isNow ? t.c.brand : k.tile }}><Txt v="micro" c={isNow ? 'onBrand' : k.deep} maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: 0.4 }}>{isNow ? 'NOW' : lab ? 'LAB' : 'THEORY'}</Txt></View>
        </Row>
        <Txt v="label" c={k.ink}>{s.name}</Txt>
        <Row style={{ gap: 5, alignItems: 'flex-start', opacity: 0.68 }}><View style={{ paddingTop: 2 }}><Icon name="clock" size={13} c={k.ink} /></View><Txt v="caption" c={k.ink} style={{ flex: 1, fontFamily: FONT.bold }}>{line}</Txt></Row>
      </View>
    </Press>
  );
}

// The website's timetable: a folder for each day, with its classes in order and the free time between them.
export default function WeekFolders({ subjects, now }) {
  return weekPlan(subjects, now).map(({ day, isToday, items, count }) => (
    <Folder key={day} tone={isToday ? 'coral' : 'neutral'} plain={isToday} icon="calendar-days" label={`${DAY_SHORT[day]} · ${count} class${count === 1 ? '' : 'es'}`} badge={isToday ? 'Today' : null} chip style={{ gap: 9 }}>
      {count ? items.map((x, i) => (x.kind === 'gap'
        ? <Row key={`gap${i}`} style={{ gap: 9 }}><Dashes /><Txt v="caption" c="muted" style={{ fontFamily: FONT.bold }}>{`free ${gapLabel(x.minutes)}`}</Txt><Dashes /></Row>
        : <ClassCard key={`${x.subject.id}${x.slot.start}${i}`} item={x} />)) : <FTxt>No classes</FTxt>}
    </Folder>
  ));
}

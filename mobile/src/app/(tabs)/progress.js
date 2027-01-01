import React, { useRef } from 'react';
import { View } from 'react-native';
import { router, useScrollToTop } from 'expo-router';
import { focusStats } from '@web/features/focus/focusStats';
import { daysText } from '@/features/StreakCard';
import { useAll, useNow } from '@/lib/data';
import { hoursMinutes } from '@/lib/dates';
import { usePrefs } from '@/lib/prefs';
import { attendance, gpaText, shortName, studyStreak, targetGpa } from '@/lib/study';
import { Card } from '@/ui/bits';
import Bars from '@/ui/Bars';
import { IconButton } from '@/ui/Button';
import Folder, { FTxt } from '@/ui/Folder';
import Screen, { Grid2, ScreenTitle } from '@/ui/Screen';
import { Part } from '@/ui/Status';
import Txt from '@/ui/Txt';

export default function Progress() {
  const now = useNow();
  const scroll = useRef(null);
  useScrollToTop(scroll);
  const { prefs } = usePrefs();
  const d = useAll({ gpa: '/grades/gpa', overview: '/subject-attendance/overview' }, {}, { focus: '/focus/sessions' });
  const target = targetGpa(prefs.profile);
  const cgpa = d.gpa?.cgpa;
  const rows = (d.overview?.subjects || []).map((s) => ({ ...s, a: attendance(s) })).filter((s) => s.a.pct != null).sort((x, y) => x.a.pct - y.a.pct);
  const low = rows.filter((s) => s.a.below).length;
  const streak = studyStreak(d.focus, now);
  const week = focusStats(d.focus, now).weekSeconds;
  return (
    <Screen logo ref={scroll} tabs data={d} head={(
      <View style={{ gap: 16 }}>
        <ScreenTitle title="Progress" right={<IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />} />
      </View>
    )}>
      <Grid2>
        <Folder tone="brand" icon="award" label="CGPA" link="See grades" onPress={() => router.push('/grades')} name={cgpa == null ? 'CGPA, no marks yet' : `CGPA ${gpaText(cgpa)} of 4.0`}>
          <FTxt v="huge">{gpaText(cgpa) || '--'}</FTxt>
          <FTxt>{cgpa == null ? 'Add your first marks' : `of 4.0${target ? `, target ${gpaText(target)}` : ''}`}</FTxt>
        </Folder>
        <Part of={d.late.focus} height={160}><Folder tone="sun" icon="flame" label="Study streak" link={streak.current ? 'Keep going' : 'See streaks'} onPress={() => router.push('/habits')} name={`${streak.current} day streak, best ${streak.best}`}>
          <FTxt v="huge" style={{ fontSize: 30 }}>{daysText(streak.current)}</FTxt>
          <FTxt>{streak.best ? `Best ${streak.best}` : 'One focus session begins a streak'}</FTxt>
        </Folder></Part>
      </Grid2>
      <Card pad={20} onPress={() => router.push('/attendance')} label={`Attendance. ${rows.slice(0, 3).map((s) => `${s.name} ${s.a.pct} percent`).join(', ') || 'Nothing marked yet'}`}>
        <View style={{ gap: 16 }}>
          <View style={{ gap: 2 }}>
            <Txt v="head">Attendance</Txt>
            <Txt v="bodySm">{!rows.length ? 'Mark a class to see it here' : low ? `${low} subject${low === 1 ? ' needs' : 's need'} attention` : 'Every subject is on track'}</Txt>
          </View>
          {rows.length ? (
            <>
              <Bars tube height={174} gap={14} items={rows.slice(0, 3).map((s) => ({ key: s.id, label: shortName(s.name), value: s.a.pct, text: `${s.a.pct}%`, color: s.color }))} />
              <Txt v="caption" c="muted" center>{rows.length > 3 ? `Lowest 3 of ${rows.length} subjects. Tap to see all.` : 'Tap to see all.'}</Txt>
            </>
          ) : null}
        </View>
      </Card>
      {d.late.focus.error ? null : <Part of={d.late.focus} height={130}><Folder icon="timer" label="Focus this week" link="See history" onPress={() => router.push('/focus-history')} name={`Focus this week: ${hoursMinutes(week)}. See history`}>
        <FTxt v="huge" style={{ fontSize: 28 }}>{hoursMinutes(week)}</FTxt>
      </Folder></Part>}
    </Screen>
  );
}

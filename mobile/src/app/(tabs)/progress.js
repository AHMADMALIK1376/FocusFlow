import React, { useRef } from 'react';
import { View } from 'react-native';
import { router, useScrollToTop } from 'expo-router';
import { focusStats } from '@web/features/focus/focusStats';
import { daysText } from '@/features/StreakCard';
import { useAll, useNow } from '@/lib/data';
import { hoursMinutes } from '@/lib/dates';
import { usePrefs } from '@/lib/prefs';
import { attendance, GPA_MAX, gpaText, shortName, studyStreak, targetGpa } from '@/lib/study';
import { Badge, Card, Row } from '@/ui/bits';
import Bars from '@/ui/Bars';
import { IconButton } from '@/ui/Button';
import Ring from '@/ui/Ring';
import Screen, { Grid2, ScreenTitle } from '@/ui/Screen';
import { Part } from '@/ui/Status';
import Tile from '@/ui/Tile';
import TopBar from '@/ui/TopBar';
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
    <Screen ref={scroll} tabs data={d} head={(
      <View style={{ gap: 16 }}>
        <TopBar />
        <ScreenTitle title="Progress" right={<IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />} />
      </View>
    )}>
      <Card tone="coral" pad={20} onPress={() => router.push('/grades')} label={cgpa == null ? 'CGPA, no marks yet' : `CGPA ${gpaText(cgpa)} of 4.0`}>
        <Row style={{ gap: 20 }}>
          <Ring size={96} stroke={8} value={((cgpa || 0) / GPA_MAX) * 100}><Txt v="stat" style={{ fontSize: 20, lineHeight: 26 }}>{gpaText(cgpa) || '--'}</Txt></Ring>
          <View style={{ flex: 1, gap: 4 }}>
            <Txt v="overline" c="onBrand" style={{ textTransform: 'uppercase' }}>CGPA</Txt>
            <Txt v="card" c="onBrand" style={{ fontSize: 22, lineHeight: 28 }}>{cgpa == null ? 'No marks yet' : `${gpaText(cgpa)} of 4.0`}</Txt>
            <Txt v="bodySm" c="onBrand">{target ? `Target ${gpaText(target)}` : cgpa == null ? 'Add your first marks' : 'Tap to set a target'}</Txt>
          </View>
        </Row>
      </Card>
      <Card tone="sage" pad={20} onPress={() => router.push('/attendance')} label={`Attendance. ${rows.slice(0, 3).map((s) => `${s.name} ${s.a.pct} percent`).join(', ') || 'Nothing marked yet'}`}>
        <View style={{ gap: 16 }}>
          <View style={{ gap: 2 }}>
            <Txt v="card">Attendance</Txt>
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
      <Part of={d.late.focus} height={96}><Card pad={20} onPress={() => router.push('/habits')} label={`${streak.current} day streak, best ${streak.best}`}>
        <Row style={{ justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt v="card" style={{ fontSize: 22, lineHeight: 28 }}>{streak.current ? `${streak.current} day streak` : 'Fresh start today'}</Txt>
            <Txt v="bodySm">{streak.best ? `Best ${streak.best}` : 'One focus session begins a streak'}</Txt>
          </View>
          {streak.current ? <Badge tone="sun" icon="flame">Keep going</Badge> : null}
        </Row>
      </Card></Part>
      {d.late.focus.error ? null : <Part of={d.late.focus}><Grid2>
        <Tile icon="timer" value={hoursMinutes(week)} label="Focus this week" onPress={() => router.push('/focus-history')} />
        <Tile icon="flame" value={daysText(streak.current)} label="Study streak" onPress={() => router.push('/habits')} />
      </Grid2></Part>}
    </Screen>
  );
}

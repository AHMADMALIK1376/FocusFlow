import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { dueLabel, openAssignments, ringColours, ringSlices, routineItems, routineTimeline, untilLabel } from '@web/features/dashboard/folderData';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { minutesNow } from '@/lib/dates';
import { asTasks, weekBadge, weekBars } from '@/lib/home';
import { minutesText, roomText, STATUS } from '@/lib/study';
import { alpha } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge, Card, Dot, Lines, Row } from '@/ui/bits';
import Folder, { FTxt } from '@/ui/Folder';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Txt from '@/ui/Txt';

// The name of a card, and the link beside it.
function Head({ title, sub, action, onPress, light }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Txt v="head" c={light ? 'onBrand' : 'ink'} accessibilityRole="header">{title}</Txt>
        {sub ? <Txt v="caption" c="muted">{sub}</Txt> : null}
      </View>
      <Press onPress={onPress} label={`${title}: ${action}`} hitSlop={14}><Txt v="card" c={light ? 'onBrand' : 'brandInk'} style={{ fontSize: 13, lineHeight: 20, textDecorationLine: light ? 'underline' : 'none' }}>{action}</Txt></Press>
    </Row>
  );
}

function ClassRow({ c, mark, nowMin }) {
  const t = useTheme();
  const done = c.state === 'done';
  const now = c.state === 'now';
  const time = (s) => fmt12(s).slice(0, -3);
  const status = STATUS[mark];
  return (
    <Press onPress={() => router.push(`/subject/${c.subject.id}`)} label={`${c.subject.name}, ${fmt12(c.startTime)}, ${done ? 'done' : now ? `on now, ${minutesText(c.end - nowMin)} left` : 'coming up'}`} scale={0.985}>
      <Row style={{ gap: 12, minHeight: 56, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 18, backgroundColor: now ? alpha(t.c.brand, 0.1) : 'transparent' }}>
        <View style={{ width: 46 }}>
          <Txt v="label" c={done ? 'muted' : 'ink'} maxFontSizeMultiplier={1.15}>{time(c.startTime)}</Txt>
          <Txt v="caption" c="muted" maxFontSizeMultiplier={1.15}>{time(c.endTime)}</Txt>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Row style={{ gap: 8 }}><Dot color={c.subject.color} /><Txt v="label" c={done ? 'muted' : 'ink'} style={{ flex: 1, fontFamily: FONT.display }}>{c.subject.name}</Txt></Row>
          <Row style={{ gap: 8, flexWrap: 'wrap' }}>
            {done ? <Badge tone={status?.tone || 'success'} icon={status?.icon || 'check'}>{status?.label || 'Done'}</Badge> : null}
            {now ? <Badge tone="brand" icon="clock">{`On now, ${minutesText(c.end - nowMin)} left`}</Badge> : null}
            {c.state === 'next' ? <Badge>Next</Badge> : null}
            {c.room ? <Txt v="caption" c="muted">{roomText(c.room)}</Txt> : null}
          </Row>
          {now ? (
            <View style={{ height: 7, marginTop: 3, borderRadius: 99, backgroundColor: alpha(t.c.brand, 0.18), overflow: 'hidden' }}>
              <View style={{ width: `${Math.min(100, Math.max(2, ((nowMin - c.start) / (c.end - c.start)) * 100))}%`, height: '100%', borderRadius: 99, backgroundColor: t.c.brand }} />
            </View>
          ) : null}
        </View>
        <Icon name="chevron-right" size={18} c="muted" />
      </Row>
    </Press>
  );
}

export function Classes({ classes, marks, now, note }) {
  return (
    <Card>
      <Head title="Today's classes" action="View week" onPress={() => router.navigate('/plan?view=week')} />
      {classes.length ? <View style={{ marginTop: 8, marginHorizontal: -8, marginBottom: -6 }}><Lines>{classes.map((c) => <ClassRow key={`${c.slot.id}${c.start}`} c={c} mark={marks[c.subject.id]} nowMin={minutesNow(now)} />)}</Lines></View>
        : <Txt v="bodySm" c="muted" center style={{ paddingVertical: 24 }}>{note || 'No classes today. Enjoy the free day.'}</Txt>}
    </Card>
  );
}

const R = 60;
const LENGTH = 2 * Math.PI * R;
const GAP = 3; // white between two slices

export function Routine({ routines, now }) {
  const t = useTheme();
  const items = routineItems(routines, now);
  const colours = ringColours(items, [t.c.brand, t.c.info, t.c.success, t.c.warn, t.c.sageDeep]);
  const slices = ringSlices(items.map((x, i) => ({ ...x, colour: colours[i] })));
  const gap = slices.length > 1 ? GAP : 0;
  const line = routineTimeline(slices, minutesNow(now));
  const done = items.filter((x) => x.done).length;
  const when = (x) => [x.time ? fmt12(x.time) : 'Any time', x.done ? 'Done' : x.minutesUntil == null ? '' : x.minutesUntil >= 0 ? untilLabel(x.minutesUntil) : 'Earlier'].filter(Boolean).join(' · ');
  return (
    <Card>
      <Head title="Daily routine" sub={items.length ? 'One slice per item today' : null} action="Open" onPress={() => router.push('/routine')} />
      {!items.length ? (
        <Txt v="bodySm" c="muted" center style={{ paddingVertical: 28 }}>Nothing on your routine today.</Txt>
      ) : (
        <>
          <View style={{ alignSelf: 'center', width: 150, height: 150, marginVertical: 12, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`${done} of ${items.length} routine items done today`}>
            <Svg width={150} height={150} viewBox="0 0 150 150" style={{ position: 'absolute' }}>
              <Circle cx={75} cy={75} r={68} fill="none" stroke={t.c.shade} strokeWidth={1.4} strokeDasharray="1 6.2" strokeLinecap="round" />
              {slices.map((s) => <Circle key={s.id} cx={75} cy={75} r={R} fill="none" stroke={s.colour} strokeWidth={14} strokeDasharray={`${Math.max(s.length * LENGTH - gap, 0.5)} ${LENGTH}`} strokeDashoffset={-s.start * LENGTH} transform="rotate(-90 75 75)" />)}
            </Svg>
            <Txt v="stat" maxFontSizeMultiplier={1.1} style={{ fontSize: 24, lineHeight: 30 }}>{`${done}/${items.length}`}</Txt>
            <Txt v="micro" c="muted" maxFontSizeMultiplier={1.1} style={{ letterSpacing: 1 }}>DONE</Txt>
          </View>
          {line.map((x, i) => (
            <View key={x.id} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ alignItems: 'center', paddingTop: 5 }}>
                <Dot color={x.colour} />
                {i < line.length - 1 ? <View style={{ flex: 1, width: 1, marginTop: 3, backgroundColor: alpha(t.c.border, 0.5) }} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: i < line.length - 1 ? 14 : 0 }}>
                <Txt v="label" c={x.done ? 'muted' : 'ink'} style={{ fontFamily: FONT.display, textDecorationLine: x.done ? 'line-through' : 'none' }}>{x.activity}</Txt>
                <Txt v="caption" c={x.soon ? 'brandInk' : 'muted'} style={{ fontFamily: FONT.bold }}>{when(x)}</Txt>
              </View>
            </View>
          ))}
        </>
      )}
    </Card>
  );
}

export function YourWeek({ subjects, now }) {
  const t = useTheme();
  const { days, line } = weekBars(subjects, now);
  return (
    <Folder icon="calendar-days" label="Your week" badge={weekBadge(subjects)} onPress={() => router.navigate('/plan?view=week')} name={`Your week: ${line}. Open`}>
      <Row style={{ gap: 8, alignItems: 'stretch' }}>
        {days.map((d) => (
          <View key={d.day} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <View style={{ width: '100%', maxWidth: 48, minHeight: 92, flexGrow: 1, borderRadius: 24, paddingVertical: 14, gap: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: d.isToday ? t.c.brand : 'transparent', backgroundColor: d.isToday ? alpha(t.c.brand, 0.08) : alpha(t.c.ink, 0.05) }}>
              {d.classes.map((c, i) => <View key={i} style={{ width: '70%', height: 12, borderRadius: 12, backgroundColor: c.color || t.c.muted }} />)}
            </View>
            <Txt v="micro" c={d.isToday ? 'brandInk' : 'muted'} style={{ fontFamily: FONT.heavy }}>{d.day[0]}</Txt>
          </View>
        ))}
      </Row>
      <FTxt style={{ marginTop: 10, fontFamily: FONT.bold }}>{line}</FTxt>
    </Folder>
  );
}

export function Assignments({ assignments, now }) {
  const t = useTheme();
  const tasks = asTasks(assignments);
  const open = openAssignments(tasks, now);
  return (
    <Card tone="coral">
      <Head title="Assignments" action="See all" light onPress={() => router.navigate('/plan?view=assignments')} />
      <View style={{ marginTop: 10, gap: 4 }}>
        {!open.length ? <Txt v="label" c="onBrand" style={{ paddingVertical: 8 }}>{tasks.length ? 'Everything is done.' : 'No assignments yet.'}</Txt> : open.map((x) => (
          <Press key={x.id} onPress={() => router.push(`/assignment?id=${x.id}`)} label={[x.title, dueLabel(x.daysLeft)].filter(Boolean).join(', ')} scale={0.985}>
            <Row style={{ gap: 12, alignItems: 'flex-start', paddingVertical: 6 }}>
              <Icon name="circle" size={18} c="onBrand" />
              <View style={{ flex: 1 }}>
                <Txt v="label" c="onBrand" style={{ fontSize: 15 }}>{x.title}</Txt>
                {dueLabel(x.daysLeft) ? (
                  <Row style={{ gap: 6 }}>{x.daysLeft <= 1 ? <Dot size={7} color={t.c.sun} /> : null}<Txt v="caption" c="onBrand" style={{ fontFamily: FONT.heavy }}>{dueLabel(x.daysLeft)}</Txt></Row>
                ) : null}
              </View>
            </Row>
          </Press>
        ))}
      </View>
    </Card>
  );
}

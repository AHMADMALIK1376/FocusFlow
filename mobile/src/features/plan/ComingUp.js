import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { G, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { BASE_H, box, colorOf, DAY, DAY_LABELS, deadlineSkyline, EMPTY, keyOf, RANGE, shade, TYPE_ORDER, UNIT_H, WEEK } from '@web/features/exams/deadlineSkyline';
import { countdownParts, groupExams, nextUp } from '@web/features/exams/examsLogic';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { fullDay } from '@/lib/dates';
import { minutesText, roomText } from '@/lib/study';
import { corners, towerAt } from '@/lib/towers';
import { mix, rgbOf } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Dot, Row } from '@/ui/bits';
import Clay from '@/ui/Clay';
import Folder, { FTxt } from '@/ui/Folder';
import Txt from '@/ui/Txt';
import { dateLabel, typeColour } from './ExamItem';

const SIDES = [['right', 0.93, 0.92], ['left', 0.86, 0.84], ['top', 1, 1]]; // how light each side is, on an empty day and on a tower

// A tower for each day, a block for each exam or deadline. The whole drawing always fits its card.
function Towers({ items, now }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState(null); // a date
  const today = now.toDateString();
  const { cells, bounds: b, monthTicks, counts } = useMemo(() => {
    const s = deadlineSkyline(items, new Date(today), RANGE.narrow);
    const { minX, minY, w, h } = s.bounds;
    return { ...s, bounds: { minX: minX + 12, minY: minY + 10, w: w - 34, h: h - 32 } }; // less empty room round it than on the website
  }, [items, today]);
  const empty = t.scheme === 'dark' ? rgbOf(t.c.border) : EMPTY;
  const sheet = (side) => cells.filter((c) => !c.list.length && !c.isToday).map((c) => `M${box(c.w, c.d, 0, BASE_H)[side].replace(/ /g, 'L')}Z`).join('');
  const day = cells.find((c) => c.list.length && keyOf(c.date) === picked);
  const tap = (e) => {
    const k = b.w / width;
    const towers = cells.filter((c) => c.list.length).map((c) => { const p = box(c.w, c.d, 0, c.list.length * UNIT_H); return { key: keyOf(c.date), top: corners(p.top), left: corners(p.left), right: corners(p.right) }; });
    setPicked(towerAt(towers, b.minX + e.nativeEvent.locationX * k, b.minY + e.nativeEvent.locationY * k, 22)?.key || null);
  };
  const label = { fontFamily: FONT.heavy, fill: t.c.muted };
  const total = Object.values(counts).reduce((x, y) => x + y, 0);
  return (
    <View>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ width: '100%', aspectRatio: b.w / b.h }} accessible accessibilityRole="image" accessibilityLabel={`Exams and deadlines of the next ${RANGE.narrow[1]} weeks: ${total}`}>
        <Svg width="100%" height="100%" viewBox={`${b.minX} ${b.minY} ${b.w} ${b.h}`}>
          {monthTicks.map((m) => <SvgText key={m.w} x={m.w * WEEK.x + 2} y={m.w * WEEK.y - 8} fontSize={9.5} {...label}>{m.label}</SvgText>)}
          {DAY_LABELS.map((l, d) => (d % 2 ? <SvgText key={d} x={(d + 0.5) * DAY.x - WEEK.x * 0.8} y={(d + 0.5) * DAY.y - WEEK.y * 0.8 + 3} fontSize={9} textAnchor="middle" {...label}>{l}</SvgText> : null))}
          {SIDES.map(([side, k]) => <Path key={side} d={sheet(side)} fill={shade(empty, k)} stroke={shade(empty, k)} strokeWidth={1.2} strokeLinejoin="round" />)}
          {cells.filter((c) => c.list.length || c.isToday).map((c) => {
            const key = keyOf(c.date);
            const top = c.list.length - 1;
            const blocks = c.list.length ? c.list : [null]; // today, with nothing due
            const lit = c.isToday || key === picked;
            return (
              <G key={key} y={key === picked ? -5 : 0}>
                {blocks.map((x, i) => {
                  const p = x ? box(c.w, c.d, i * UNIT_H, (i + 1) * UNIT_H) : box(c.w, c.d, 0, BASE_H);
                  const rgb = x ? colorOf(x.type) : [180, 170, 240];
                  const see = x && (x.isDone || c.isPast) ? 0.45 : 1;
                  return SIDES.map(([side, flat, tall]) => {
                    const fill = shade(rgb, x ? tall : flat, see);
                    const edge = side === 'top' && lit && i >= top;
                    return <Polygon key={`${i}${side}`} points={p[side]} fill={fill} stroke={edge ? (key === picked ? t.c.ink : t.c.brand) : fill} strokeWidth={edge ? 1.8 : 1.2} strokeLinejoin="round" />;
                  });
                })}
              </G>
            );
          })}
        </Svg>
        <Pressable onPress={tap} accessible={false} importantForAccessibility="no" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      </View>
      <View style={{ minHeight: 44, marginTop: 4 }}>
        {day ? (
          <>
            <Txt v="label" style={{ fontFamily: FONT.display }}>{fullDay(picked)}{day.isToday ? <Txt v="caption" c="brandInk" style={{ fontFamily: FONT.bold }}>  Today</Txt> : null}</Txt>
            {day.list.map((x) => (
              <Row key={x.id} style={{ gap: 7, alignItems: 'flex-start', marginTop: 2 }}>
                <View style={{ paddingTop: 5 }}><Dot size={9} color={typeColour(x.type)} /></View>
                <Txt v="caption" c={x.isDone ? 'muted' : 'ink'} style={[{ flex: 1 }, x.isDone && { textDecorationLine: 'line-through' }]}>{[x.type, x.title, x.subjectName, fmt12(x.time)].filter(Boolean).join(' · ')}</Txt>
              </Row>
            ))}
          </>
        ) : <Txt v="caption" c="muted">{total ? 'Tap a tower to see what is due that day.' : 'Your exams and deadlines will stand here as towers.'}</Txt>}
      </View>
      <Row style={{ flexWrap: 'wrap', columnGap: 14, rowGap: 5, marginTop: 6 }}>
        {TYPE_ORDER.map((k) => <Row key={k} style={{ gap: 6 }}><View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: typeColour(k) }} /><Txt v="caption" c={counts[k] ? 'ink' : 'muted'} style={counts[k] && { fontFamily: FONT.bold }}>{counts[k] ? `${k} ${counts[k]}` : k}</Txt></Row>)}
      </Row>
    </View>
  );
}

function NextUp({ exams, now }) {
  const t = useTheme();
  const next = nextUp(exams, now);
  const x = next?.item;
  const parts = x ? countdownParts(next.at, now) : null;
  const more = groupExams(exams, now).today.filter((e) => e.id !== x?.id);
  return (
    <Folder tone="coral" plain icon="clock" label="Coming up">
      {x ? (
        <>
          <Txt v="micro" c="muted" style={{ fontFamily: FONT.display, textTransform: 'uppercase', letterSpacing: 0.6 }}>{next.isExam ? `Next ${x.type.toLowerCase()}` : 'Next deadline'}</Txt>
          <FTxt v="mid" style={{ fontSize: 19, lineHeight: 24 }}>{[x.subjectName, x.title].filter(Boolean).join(': ')}</FTxt>
          <FTxt>{[dateLabel(x.date), fmt12(x.time), roomText(x.location), x.duration ? minutesText(Number(x.duration)) : null].filter(Boolean).join(' · ')}</FTxt>
          <Row style={{ gap: 8, marginTop: 10 }} accessible accessibilityLabel={`${parts.days} days, ${parts.hours} hours and ${parts.minutes} minutes to go`}>
            {[[parts.days, 'days'], [parts.hours, 'hours'], [parts.minutes, 'min']].map(([n, unit]) => (
              <View key={unit} style={{ flex: 1, alignItems: 'center', borderRadius: 16, paddingVertical: 8, backgroundColor: mix(t.c.brand, t.c.surface, 0.1) }}>
                <Txt v="stat" c="brandInk" maxFontSizeMultiplier={1.1} style={{ fontSize: 24, lineHeight: 28 }}>{n}</Txt>
                <Txt v="micro" c="muted" maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.display, textTransform: 'uppercase' }}>{unit}</Txt>
              </View>
            ))}
          </Row>
        </>
      ) : <FTxt style={{ fontSize: 13.5, lineHeight: 20 }}>Nothing coming up. Add an exam or a deadline to see a countdown here.</FTxt>}
      {more.length ? <View style={{ marginTop: 10, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: mix(t.c.warn, t.c.surface, 0.16) }}><Txt v="caption" c="warnInk" style={{ fontFamily: FONT.bold }}>{`Today: ${more.map((e) => [e.subjectName, e.title, e.time ? `at ${fmt12(e.time)}` : ''].filter(Boolean).join(' ')).join(', ')}`}</Txt></View> : null}
    </Folder>
  );
}

export default function ComingUp({ exams, now }) {
  return (
    <Clay fill="blushFade" style={{ padding: 16, gap: 14 }}>
      <View>
        <Txt v="card" accessibilityRole="header">{"What's coming up"}</Txt>
        <Txt v="caption" c="muted" style={{ marginTop: 2 }}>{"A tower per day, a block per exam or deadline in its type's colour. Tap a tower for its day."}</Txt>
      </View>
      <Towers items={exams} now={now} />
      <NextUp exams={exams} now={now} />
    </Clay>
  );
}

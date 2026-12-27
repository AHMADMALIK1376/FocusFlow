import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { EMPTY_RGB, FACE_LEFT, FACE_RIGHT, FACE_TOP, faceFill, levelRgb } from '@web/features/attendance/skylinePaint';
import { DAY_LABELS, DAYS, slabLayout, towerFaces, VIEWS, weeksInView } from '@web/features/attendance/skylineYear';
import { towerAt } from '@/lib/towers';
import { alpha, rgbOf } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const SIDES = [['right', FACE_RIGHT], ['left', FACE_LEFT], ['top', FACE_TOP]];
const TRIM = 20; // the website leaves 28 empty round the drawing; a phone needs that room
const points = (p) => p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');
export const emptyRgb = (t) => (t.scheme === 'dark' ? rgbOf(t.c.border) : EMPTY_RGB);

// The website's big skyline for some weeks of a year (all: yearOfDays, win: { start, end }), always as wide as its card.
// view: iso, side or top. onPick(day): a tower was tapped.
export default function BigSkyline({ all, win, view, picked, onPick, label }) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const { start, end } = win;
  const s = useMemo(() => {
    const { cells, ticks, maxTowerH } = weeksInView(all, { start, end });
    const box = slabLayout(VIEWS[view], end - start, maxTowerH);
    const towers = cells.map((c) => ({ c, ...towerFaces(c, VIEWS[view], box.oX, box.oY) }));
    const plain = towers.filter(({ c }) => !c.hasClass && !c.dayOff);
    const sheet = (side) => plain.map((x) => `M${x[side].map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z`).join('');
    return { ...box, ticks, towers, real: towers.filter(({ c }) => c.hasClass || c.dayOff), flat: { top: sheet('top'), right: sheet('right'), left: sheet('left') } };
  }, [all, start, end, view]);
  const w = s.width - TRIM * 2;
  const h = s.height - TRIM * 2;
  const scale = width ? w / width : 1; // drawing units in one point of the screen
  const letters = { fontSize: Math.max(10, 9.5 * scale), fontFamily: FONT.heavy, fill: t.c.muted, textAnchor: 'middle' };
  const at = ([x, y]) => [s.oX + x, s.oY + y];
  const line = (a, b) => { const [x1, y1] = at(a); const [x2, y2] = at(b); return <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={alpha(t.c.ink, 0.22)} strokeWidth={Math.max(1, scale * 0.8)} />; };
  const word = (key, p, text) => { const [x, y] = at(p); return <SvgText key={key} x={x} y={y} {...letters}>{text}</SvgText>; };
  const brand = rgbOf(t.c.brand);
  const empty = emptyRgb(t);
  const sage = rgbOf(t.c.sage);
  const paint = (c) => (c.hasClass ? levelRgb(brand, c.level) : c.dayOff.kind === 'substitute_day' ? empty : sage);
  const chosen = s.towers.find((x) => x.c.key === picked);
  const tap = (e) => {
    const hit = towerAt(s.towers, TRIM + e.nativeEvent.locationX * scale, TRIM + e.nativeEvent.locationY * scale, 16 * scale);
    if (hit) onPick(hit.c.key);
  };
  const days = s.axes.showDays;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ width: '100%', aspectRatio: w / h }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width="100%" height="100%" viewBox={`${TRIM} ${TRIM} ${w} ${h}`}>
        {SIDES.map(([side, k]) => <Path key={side} d={s.flat[side]} fill={faceFill(empty, k)} stroke={faceFill(empty, k)} strokeWidth={1.2} strokeLinejoin="round" />)}
        {s.real.map((x) => (
          <G key={x.c.key}>
            {SIDES.map(([side, k]) => <Polygon key={side} points={points(x[side])} fill={faceFill(paint(x.c), k)} stroke={faceFill(paint(x.c), k)} strokeWidth={1.2} strokeLinejoin="round" />)}
            {x.c.dayOff ? <Polygon points={points(x.top)} fill="none" stroke={alpha(t.c.ink, 0.45)} strokeWidth={1.1} strokeDasharray="3 2.5" strokeLinejoin="round" /> : null}
          </G>
        ))}
        {chosen ? <Polygon points={points(chosen.top)} fill="none" stroke={t.c.ink} strokeWidth={Math.max(1.8, 1.5 * scale)} strokeLinejoin="round" /> : null}
        {line(s.axes.monthAnchor(0), s.axes.monthAnchor(end - start))}
        {days && view !== 'top' ? line(s.axes.dayAnchor(0), s.axes.dayAnchor(DAYS)) : null}
        {s.ticks.map((m) => word(m.w, s.axes.monthLabel(m.w), m.label))}
        {days ? DAY_LABELS.map((d, i) => (scale < 1.6 || i === 3 || i === 5 ? word(`d${i}`, view === 'top' ? [-10, (i + 0.5) * VIEWS.top.DAY.y + letters.fontSize * 0.36] : s.axes.dayLabel(i + 0.5), d) : null)) : null}
      </Svg>
      <Pressable onPress={tap} accessible={false} importantForAccessibility="no" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
    </View>
  );
}

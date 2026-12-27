import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import Svg, { G, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { EMPTY_RGB, FACE_LEFT, FACE_RIGHT, FACE_TOP, faceFill, levelRgb } from '@web/features/attendance/skylinePaint';
import { buildSkyline } from '@web/features/attendance/skylineShapes';
import { skylinePieces } from '@/lib/home';
import { rgbOf } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, ListRow, Row } from '@/ui/bits';
import Clay from '@/ui/Clay';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import { Sheet } from '@/ui/Sheet';
import Txt from '@/ui/Txt';

const FACES = [['right', FACE_RIGHT], ['left', FACE_LEFT], ['top', FACE_TOP]];

// The website's 3D attendance skyline, drawn from the same shapes: a tower per class day, taller for more classes attended.
export default function Skyline({ days, now }) {
  const t = useTheme();
  const thisYear = now.getFullYear();
  const [year, setYear] = useState(thisYear);
  const [picking, setPicking] = useState(false);
  const brand = rgbOf(t.c.brand);
  const empty = t.scheme === 'dark' ? rgbOf(t.c.border) : EMPTY_RGB;
  const today = now.toDateString();
  const sky = useMemo(() => {
    const s = buildSkyline(Object.fromEntries((days || []).map((d) => [d.date, d])), year, new Date(today));
    return { ...s, ...skylinePieces(s.towers) };
  }, [days, year, today]);
  const years = [...new Set([thisYear, ...(days || []).map((d) => Number(d.date.slice(0, 4)))])].sort((a, b) => b - a);
  const any = sky.stats.classDayCount > 0;
  const [, , w, h] = sky.viewBox.split(' ').map(Number);

  return (
    <Card>
      <Txt v="head" accessibilityRole="header">Attendance skyline</Txt>
      <Row style={{ gap: 12, marginTop: 4 }}>
        <Txt v="caption" c="muted" style={{ flex: 1 }}>{any ? 'This term in 3D. Tap it for each subject' : 'Mark attendance after a class to see it here'}</Txt>
        <Press onPress={() => setPicking(true)} label={`Year ${year}. Change`} hitSlop={8}>
          <Clay fill="coral" shadow="clayBrand" radius={99} style={{ paddingVertical: 7, paddingHorizontal: 14 }}>
            <Row style={{ gap: 6 }}><Txt v="label" c="onBrand">{year}</Txt><Icon name="chevron-down" size={14} c="onBrand" /></Row>
          </Clay>
        </Press>
      </Row>
        <Press onPress={() => router.push('/attendance')} scale={0.99} label={`Attendance skyline for ${year}: ${sky.stats.total} classes attended on ${sky.stats.classDayCount} days. Open attendance`} style={{ marginTop: 8 }}>
          <Svg width="100%" style={{ width: '100%', aspectRatio: Math.min(2.2, Math.max(1.5, w / h)) }} viewBox={sky.viewBox}>
            {FACES.map(([side, k]) => <Path key={side} d={sky.flat[side]} fill={faceFill(empty, k)} stroke={faceFill(empty, k)} strokeWidth={1} strokeLinejoin="round" />)}
            {sky.towers.map((x) => {
              const rgb = levelRgb(brand, x.level);
              return <G key={x.key}>{FACES.map(([side, k]) => <Polygon key={side} points={x[side]} fill={faceFill(rgb, k)} stroke={faceFill(rgb, k)} strokeWidth={1} strokeLinejoin="round" />)}</G>;
            })}
            {sky.months.map((m) => <SvgText key={`${m.label}${m.x}`} x={m.x} y={m.y} fontSize={10} fontFamily={FONT.heavy} fill={t.c.muted}>{m.label}</SvgText>)}
            {sky.days.map((d, i) => <SvgText key={i} x={d.x} y={d.y} fontSize={9} fontFamily={FONT.heavy} fill={t.c.muted} textAnchor="end">{d.label}</SvgText>)}
          </Svg>
        </Press>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        <Txt v="micro" c="muted" style={{ fontFamily: FONT.bold }}>{sky.range}</Txt>
        <Row style={{ gap: 4 }} importantForAccessibility="no-hide-descendants">
          <Txt v="micro" c="muted">Less</Txt>
          {[0, 1, 2, 3, 4].map((l) => <View key={l} style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: faceFill(l ? levelRgb(brand, l) : empty, 1) }} />)}
          <Txt v="micro" c="muted">More</Txt>
        </Row>
      </Row>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Year">
        <View style={{ marginHorizontal: -12 }}>{years.map((y) => <ListRow key={y} title={String(y)} right={y === year ? <Icon name="check" c="brandInk" /> : null} onPress={() => { setYear(y); setPicking(false); }} />)}</View>
      </Sheet>
    </Card>
  );
}

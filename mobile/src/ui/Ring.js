import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { FONT } from '@/theme/tokens';
import { alpha } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { inner, outer } from './Clay';

// Where each part of the dial sits. Same sums as ProgressRing in the design system.
export function ringLayout(size, stroke = 10, withMarks = false) {
  const c = size / 2;
  const markFont = withMarks ? Math.max(11, Math.round(size * 0.075)) : 0;
  const tickOuter = c - 1 - (withMarks ? markFont * 1.45 : 0);
  const tickMajor = Math.max(3, size * 0.055);
  const grooveOuter = tickOuter - tickMajor - Math.max(2, size * 0.02);
  const arcW = Math.max(3, Math.round(stroke * 0.6));
  const grooveW = arcW + Math.max(4, size * 0.03);
  return {
    c, markFont, markR: c - markFont * 0.75, tickOuter, tickMajor, tickMinor: tickMajor * 0.55, tickCount: size < 100 ? 40 : 60,
    grooveOuter, grooveW, arcW, arcR: grooveOuter - grooveW / 2, discR: grooveOuter - grooveW, knobR: Math.max(4, grooveW * 0.6),
  };
}

export default function Ring({ value = 0, size = 120, stroke = 10, marks, label, children }) {
  const t = useTheme();
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const L = ringLayout(size, stroke, Boolean(marks));
  const { c } = L;
  const circ = 2 * Math.PI * L.arcR;
  const deg = (pct / 100) * 2 * Math.PI;
  const off = alpha(t.c.ink, 0.16);
  const disc = (r) => ({ position: 'absolute', left: c - r, top: c - r, width: r * 2, height: r * 2, borderRadius: r });
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={label || `${Math.round(pct)} percent`}>
      <View style={[disc(L.grooveOuter), { backgroundColor: t.c.surface2, boxShadow: t.shadow.neuInset }]} />
      <View style={[disc(L.discR), { backgroundColor: t.c.surface, boxShadow: outer(t.shadow.neuSm) }]} />
      <View style={[disc(L.discR), { boxShadow: inner(t.shadow.neuSm) }]} />
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        {Array.from({ length: L.tickCount }, (_, i) => {
          const major = i % 5 === 0;
          const a = (i / L.tickCount) * 2 * Math.PI;
          const r1 = L.tickOuter - (major ? L.tickMajor : L.tickMinor);
          const lit = i === 0 || (i / L.tickCount) * 100 <= pct + 1e-9;
          return (
            <Line key={i} x1={c + r1 * Math.sin(a)} y1={c - r1 * Math.cos(a)} x2={c + L.tickOuter * Math.sin(a)} y2={c - L.tickOuter * Math.cos(a)}
              stroke={lit ? t.c.brand : off} strokeWidth={major ? Math.max(1.6, size * 0.012) : Math.max(1, size * 0.007)} strokeLinecap="round" />
          );
        })}
        {(marks || []).slice(0, 4).map((m, j) => {
          const a = (j * Math.PI) / 2;
          return (
            <SvgText key={m} x={c + L.markR * Math.sin(a)} y={c - L.markR * Math.cos(a) + L.markFont * 0.36} textAnchor="middle" fill={t.c.ink} fontSize={L.markFont} fontFamily={FONT.display}>{m}</SvgText>
          );
        })}
        {pct > 0 ? (
          <Circle cx={c} cy={c} r={L.arcR} fill="none" stroke={t.c.brand} strokeWidth={L.arcW} strokeLinecap="round"
            strokeDasharray={`${circ} ${circ}`} strokeDashoffset={circ * (1 - pct / 100)} transform={`rotate(-90 ${c} ${c})`} />
        ) : null}
        {size >= 76 ? (
          <Circle cx={c + L.arcR * Math.sin(deg)} cy={c - L.arcR * Math.cos(deg)} r={L.knobR} fill={t.c.sage} stroke={t.c.surface} strokeWidth={Math.max(1.5, L.knobR * 0.3)} />
        ) : null}
      </Svg>
      <View style={[disc(L.discR), { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </View>
  );
}

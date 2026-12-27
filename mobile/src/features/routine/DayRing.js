import React from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { DEFAULT_ROUTINE_COLOR } from '@web/features/routine/routinePlan';
import { colourOn, dayCounts, sliceAt, stateOn } from '@/lib/routine';
import { alpha } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { inner, outer } from '@/ui/Clay';
import Txt from '@/ui/Txt';

// The colour an activity has on a day: green once ticked, red once missed, its own colour until then.
export function useStateColour(day, now) {
  const { c } = useTheme();
  return (r) => ({ done: c.sage, missed: c.focus })[stateOn(r, day, now)] || colourOn(r, day) || DEFAULT_ROUTINE_COLOR;
}

// A day as a ring with one slice for each activity (the website's DonutChart). onTap(activity): makes the slices tappable.
export default function DayRing({ list, day, now, size = 240, amount = 0.11, onTap }) {
  const t = useTheme();
  const colour = useStateColour(day, now);
  const counts = dayCounts(list, day, now);
  const small = size < 200;
  const c = size / 2;
  const r = c - (small ? 17 : 38);
  const w = Math.round(size * amount);
  const pad = Math.max(small ? 3 : 6, size * 0.03);
  const groove = r + w / 2 + pad;
  const disc = r - w / 2 - pad;
  const around = 2 * Math.PI * r;
  const slice = 360 / list.length;
  const tick = groove + Math.max(3, size * 0.012);
  const long = Math.max(4, size * 0.045);
  const ticks = small ? 40 : 60;
  const round = (q) => ({ position: 'absolute', left: c - q, top: c - q, width: q * 2, height: q * 2, borderRadius: q });
  const tap = (e) => {
    const i = sliceAt(e.nativeEvent.locationX - c, e.nativeEvent.locationY - c, list.length, disc, groove + 10);
    if (i >= 0) onTap(list[i]);
  };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[round(groove), { backgroundColor: t.c.surface2, boxShadow: t.shadow.neuInset }]} />
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        {Array.from({ length: ticks }, (_, i) => {
          const a = (i / ticks) * 2 * Math.PI;
          const lit = stateOn(list[Math.floor((i / ticks) * list.length)], day, now) === 'done';
          const end = tick + (i % 5 ? long * 0.6 : long);
          return <Line key={i} x1={c + tick * Math.sin(a)} y1={c - tick * Math.cos(a)} x2={c + end * Math.sin(a)} y2={c - end * Math.cos(a)} stroke={lit ? t.c.sageMid : alpha(t.c.ink, 0.16)} strokeWidth={i % 5 ? 1.1 : 2} strokeLinecap="round" />;
        })}
        {list.map((x, i) => <Circle key={x.id} cx={c} cy={c} r={r} fill="none" stroke={colour(x)} strokeWidth={w} strokeDasharray={`${((slice - (list.length > 1 ? 2 : 0)) / 360) * around} ${around}`} transform={`rotate(${i * slice - 90} ${c} ${c})`} />)}
      </Svg>
      <View style={[round(disc), { backgroundColor: t.c.surface, boxShadow: outer(t.shadow.neuSm) }]} />
      <View style={[round(disc), { alignItems: 'center', justifyContent: 'center', boxShadow: inner(t.shadow.neuSm) }]}>
        <Txt v="stat" maxFontSizeMultiplier={1.1} style={{ fontSize: small ? 15 : 28, lineHeight: small ? 19 : 34 }}>{`${counts.done}/${list.length}`}</Txt>
        {small ? null : <Txt v="micro" c="muted" maxFontSizeMultiplier={1.1}>DONE</Txt>}
        {!small && counts.missed ? <Txt v="micro" c="focusInk" maxFontSizeMultiplier={1.1}>{`${counts.missed} missed`}</Txt> : null}
      </View>
      {onTap ? <Pressable onPress={tap} accessible={false} importantForAccessibility="no" style={{ position: 'absolute', width: size, height: size }} /> : null}
    </View>
  );
}

import React, { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { arcDash, electronPoint, isAtRisk, nucleusScale, overallValue, ringRadii, ringStroke, ringTilts, subjectValue, viewFor } from '@web/components/subjects/atomGeometry';
import { buildStats, groupGrades } from '@web/features/subjects/subjectStats';
import { useAll } from '@/lib/data';
import { isCurrent } from '@/lib/study';
import { alpha } from '@/theme/colour';
import { FONT, GUTTER } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, Dot, EmptyState, Row, Segments } from '@/ui/bits';
import Clay from '@/ui/Clay';
import PageHead from '@/ui/PageHead';
import Press from '@/ui/Press';
import Screen from '@/ui/Screen';
import Txt from '@/ui/Txt';

const MODES = [{ value: 'one', label: 'One' }, { value: 'all', label: 'All' }, { value: 'overall', label: 'Overall' }];
const METRICS = [{ value: 'attendance', label: 'Attendance' }, { value: 'grade', label: 'Grade' }];
const OVERALL = { attendance: 'Overall attendance', grade: 'Overall grade' };
const HIGH = 0.72; // the rings are tipped back, so the picture is not as high as it is wide

const flat = (rx) => Math.cos((rx * Math.PI) / 180);

// The semester as an atom, like the website's: the whole of it is the middle, and every subject a ring around it.
export default function Progress() {
  const t = useTheme();
  const width = Math.min(useWindowDimensions().width, 560) - 2 * GUTTER - 24;
  const [mode, setMode] = useState('all');
  const [metric, setMetric] = useState('attendance');
  const [picked, setPicked] = useState(null);
  const d = useAll({ subjects: '/subjects', overview: '/subject-attendance/overview', grades: '/grades' });
  const stats = buildStats({ subjects: (d.subjects || []).filter(isCurrent), attendanceOverview: d.overview, gradesBySubject: groupGrades(d.grades) });
  const list = stats.subjects;
  const chosen = list.find((s) => s.id === picked) || list[0];
  const radii = ringRadii(list.length);
  const tilts = ringTilts(list.length);
  const stroke = ringStroke(list.length);
  const overall = overallValue(stats.overall, metric);
  const whole = mode === 'overall' || !chosen;
  const value = whole ? overall : subjectValue(chosen, metric);
  const risk = metric === 'attendance' && isAtRisk(value.pct);
  const middle = width * 0.24 * nucleusScale(mode);
  const colour = (s) => s.color || t.c.brand;

  // A tap picks the ring nearest to it.
  const tap = (e) => {
    const x = (e.nativeEvent.locationX / width) * 100 - 50;
    const y = ((e.nativeEvent.locationY - (width * HIGH) / 2) / width) * 100;
    const off = (i) => { const a = (-tilts[i].rz * Math.PI) / 180; return Math.abs(Math.hypot(x * Math.cos(a) - y * Math.sin(a), (x * Math.sin(a) + y * Math.cos(a)) / flat(tilts[i].rx)) - radii[i]); };
    const best = list.map((_, i) => i).sort((a, b) => off(a) - off(b))[0];
    if (best !== undefined && off(best) < 6) setPicked(list[best].id);
  };

  return (
    <Screen logo tab="subjects" data={d} head={<PageHead back title="Progress" accent="graph" sub="Your semester as an atom. Every ring is a subject, filled as far as you are." pose="happy" />}>
      {!list.length ? <EmptyState title="No subjects yet" text="Add a subject and it gets its own ring here" /> : (
        <Card pad={12} style={{ gap: 12 }}>
          <Segments label="View" value={mode} options={MODES} onChange={setMode} />
          <Segments label="Measure" value={metric} options={METRICS} onChange={setMetric} />
          <View style={{ width, height: width * HIGH, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={width} height={width * HIGH} viewBox={`-50 ${-50 * HIGH} 100 ${100 * HIGH}`} style={{ position: 'absolute' }}>
              {list.map((s, i) => {
                const on = s === chosen;
                const look = viewFor(mode, on, radii[i]);
                const w = on && mode !== 'overall' ? stroke * 1.5 : stroke;
                const { pct } = subjectValue(s, metric);
                const dash = arcDash(pct);
                const end = electronPoint(pct, radii[i], 0, 0);
                const around = 2 * Math.PI * radii[i];
                return (
                  <G key={s.id} opacity={look.opacity} transform={`rotate(${tilts[i].rz}) scale(${look.scale * 0.98} ${look.scale * 0.98 * flat(tilts[i].rx)})`}>
                    <Circle r={radii[i]} fill="none" stroke={colour(s)} strokeWidth={dash ? w * 0.6 : w} strokeOpacity={dash ? 0.18 : 0.55} strokeDasharray={dash ? undefined : `${w} ${w * 1.6}`} />
                    {dash ? <Circle r={radii[i]} fill="none" stroke={colour(s)} strokeWidth={w} strokeLinecap="round" strokeDasharray={`${(dash.dash / 100) * around} ${around}`} transform="rotate(-90)" /> : null}
                    {end ? <Circle cx={end.x} cy={end.y} r={Math.max(1.7, w * 1.1)} fill={colour(s)} stroke={t.c.surface} strokeWidth={Math.max(0.6, w * 0.3)} /> : null}
                  </G>
                );
              })}
            </Svg>
            <Clay fill={t.c.surface} radius={middle} style={{ width: middle, height: middle, alignItems: 'center', justifyContent: 'center' }}>
              <Txt v="stat" c={metric === 'attendance' && isAtRisk(overall.pct) ? 'warnInk' : 'ink'} maxFontSizeMultiplier={1} style={{ fontSize: overall.main ? middle * 0.28 : middle * 0.13, lineHeight: middle * 0.36 }}>{overall.main || 'No data yet'}</Txt>
            </Clay>
            <Pressable onPress={tap} accessible={false} style={{ position: 'absolute', width, height: width * HIGH }} />
          </View>
          <View style={{ alignItems: 'center', minHeight: 100 }} accessibilityLiveRegion="polite">
            {whole ? null : <Txt v="overline" c="muted">{[chosen.code, chosen.isLab ? 'Lab' : ''].filter(Boolean).join(' · ')}</Txt>}
            <Txt v="card" center>{whole ? OVERALL[metric] : chosen.name}</Txt>
            <Txt v="hero" c={risk ? 'warnInk' : 'ink'} style={{ fontSize: value.main ? 36 : 18, lineHeight: value.main ? 44 : 30 }}>{value.main || 'No data yet'}</Txt>
            {value.detail ? <Txt v="bodySm" c="muted" center>{value.detail}</Txt> : null}
            {risk ? <Txt v="caption" c="warnInk" style={{ fontFamily: FONT.bold }}>Below the attendance minimum</Txt> : null}
          </View>
          <Row style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            {list.map((s) => {
              const v = subjectValue(s, metric);
              const on = s === chosen;
              return (
                <Press key={s.id} onPress={() => { setPicked(s.id); if (mode === 'overall') setMode('one'); }} selected={on} label={`${s.name}, ${v.main || 'no data yet'}`} hitSlop={3} style={{ maxWidth: '100%' }}>
                  <Row style={{ gap: 7, minHeight: 36, paddingHorizontal: 12, borderRadius: 99, backgroundColor: t.c.surface2, borderWidth: 1.5, borderColor: on ? colour(s) : alpha(t.c.ink, 0.06) }}><Dot color={colour(s)} /><Txt v="caption" style={{ flexShrink: 1, fontFamily: FONT.bold }}>{s.code || s.name}</Txt><Txt v="caption" c={metric === 'attendance' && isAtRisk(v.pct) ? 'warnInk' : 'muted'} style={{ fontFamily: FONT.bold }}>{v.main || 'No data'}</Txt></Row>
                </Press>
              );
            })}
          </Row>
        </Card>
      )}
    </Screen>
  );
}

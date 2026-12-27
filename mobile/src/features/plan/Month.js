import React, { useState } from 'react';
import { View } from 'react-native';
import { monthWeeks } from '@web/features/exams/examsLogic';
import { DAYS, fullDay, MONTHS, SHORT, ymd } from '@/lib/dates';
import { alpha } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, Row } from '@/ui/bits';
import Button, { RoundButton } from '@/ui/Button';
import Press from '@/ui/Press';
import Txt from '@/ui/Txt';
import { typeColour } from './ExamItem';

const MARKS = 3;

// A month of exams and deadlines, Monday first, as wide as the card: a mark for each one in the colour of its kind.
// Tapping a day lists it underneath (renderItem).
export default function Month({ items, now, renderItem }) {
  const t = useTheme();
  const [at, setAt] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [picked, setPicked] = useState(() => ymd(now));
  const move = (n) => setAt((d) => new Date(d.getFullYear(), d.getMonth() + n, 1));
  const byDay = {};
  for (const x of items) (byDay[x.date] = byDay[x.date] || []).push(x);
  for (const list of Object.values(byDay)) list.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const today = ymd(now);
  const list = byDay[picked] || [];
  return (
    <Card pad={12} style={{ gap: 10 }}>
      <Row style={{ gap: 6 }}>
        <Txt v="card" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ flex: 1, paddingLeft: 4 }}>{`${MONTHS[at.getMonth()]} ${at.getFullYear()}`}</Txt>
        <Button kind="quiet" size="sm" tight onPress={() => { setAt(new Date(now.getFullYear(), now.getMonth(), 1)); setPicked(today); }}>Today</Button>
        <RoundButton icon="chevron-left" fill="surface2" size={36} label="Month before" onPress={() => move(-1)} />
        <RoundButton icon="chevron-right" fill="surface2" size={36} label="Month after" onPress={() => move(1)} />
      </Row>
      <View style={{ gap: 4 }}>
        <Row style={{ gap: 4 }}>{DAYS.map((d) => <Txt key={d} v="micro" c="muted" center maxFontSizeMultiplier={1.05} style={{ flex: 1, fontFamily: FONT.display }}>{SHORT[d]}</Txt>)}</Row>
        {monthWeeks(at.getFullYear(), at.getMonth()).map((week) => (
          <Row key={ymd(week[0])} style={{ gap: 4 }}>
            {week.map((d) => {
              const iso = ymd(d);
              const has = byDay[iso] || [];
              const on = iso === picked;
              const other = d.getMonth() !== at.getMonth();
              return (
                <Press key={iso} onPress={() => setPicked(iso)} selected={on} label={`${fullDay(iso)}${has.length ? `, ${has.length} due` : ''}`} style={{ flex: 1, minWidth: 0, opacity: other ? 0.45 : 1 }}>
                  <View style={{ minHeight: 56, borderRadius: 13, paddingTop: 4, paddingHorizontal: 4, gap: 3, borderWidth: 2, borderColor: iso === today ? t.c.brand : 'transparent', backgroundColor: on ? t.c.blush : other ? 'transparent' : alpha(t.c.ink, 0.035) }}>
                    <Txt v="caption" center c={iso === today ? 'brandInk' : 'ink'} maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.display }}>{d.getDate()}</Txt>
                    {has.slice(0, MARKS).map((x) => <View key={x.id} style={{ height: 5, borderRadius: 3, backgroundColor: typeColour(x.type), opacity: x.isDone ? 0.45 : 1 }} />)}
                    {has.length > MARKS ? <Txt v="micro" c="muted" center maxFontSizeMultiplier={1} style={{ fontSize: 9, lineHeight: 11 }}>{`+${has.length - MARKS}`}</Txt> : null}
                  </View>
                </Press>
              );
            })}
          </Row>
        ))}
      </View>
      <Txt v="label" accessibilityRole="header" style={{ paddingHorizontal: 4, marginTop: 4, fontFamily: FONT.display, fontSize: 15 }}>{fullDay(picked)}</Txt>
      {list.length ? list.map(renderItem) : <Txt v="bodySm" c="muted" style={{ paddingHorizontal: 4, paddingBottom: 6 }}>Nothing due on this day.</Txt>}
    </Card>
  );
}

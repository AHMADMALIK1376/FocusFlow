import React, { useState } from 'react';
import { View } from 'react-native';
import { monthWeeks } from '@web/features/exams/examsLogic';
import { DAYS, fullDay, MONTHS, ymd } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, Dot, Row } from '@/ui/bits';
import { IconButton } from '@/ui/Button';
import Press from '@/ui/Press';
import Txt from '@/ui/Txt';

// A month of deadlines: a dot per item in its subject's colour. Tapping a day lists that day (renderDay).
export default function Month({ items, now, renderDay }) {
  const t = useTheme();
  const [at, setAt] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [picked, setPicked] = useState(() => ymd(now));
  const move = (n) => setAt((d) => new Date(d.getFullYear(), d.getMonth() + n, 1));
  const byDay = {};
  for (const x of items) (byDay[x.date] = byDay[x.date] || []).push(x);
  const today = ymd(now);
  const list = byDay[picked] || [];
  return (
    <>
      <Card pad={12}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <IconButton icon="chevron-left" label="Month before" onPress={() => move(-1)} />
          <Txt v="card" accessibilityRole="header" accessibilityLiveRegion="polite">{`${MONTHS[at.getMonth()]} ${at.getFullYear()}`}</Txt>
          <IconButton icon="chevron-right" label="Month after" onPress={() => move(1)} />
        </Row>
        <Row>{DAYS.map((d) => <Txt key={d} v="micro" c="muted" center style={{ flex: 1 }}>{d[0]}</Txt>)}</Row>
        {monthWeeks(at.getFullYear(), at.getMonth()).map((week) => (
          <Row key={ymd(week[0])}>
            {week.map((d) => {
              const iso = ymd(d);
              const has = byDay[iso] || [];
              const on = iso === picked;
              const other = d.getMonth() !== at.getMonth();
              return (
                <Press key={iso} onPress={() => setPicked(iso)} selected={on} label={`${fullDay(iso)}${has.length ? `, ${has.length} due` : ''}`} style={{ flex: 1, padding: 2 }}>
                  <View style={{ minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 3, borderWidth: 2, borderColor: iso === today ? t.c.brand : 'transparent', backgroundColor: on ? t.c.blush : 'transparent' }}>
                    <Txt v="label" c={other ? 'muted' : 'ink'} maxFontSizeMultiplier={1.2} style={other ? { opacity: 0.6 } : null}>{d.getDate()}</Txt>
                    <Row style={{ gap: 2, height: 6 }}>{has.slice(0, 3).map((x) => <Dot key={x.key} color={x.subjectColor || t.c.brand} size={6} />)}</Row>
                  </View>
                </Press>
              );
            })}
          </Row>
        ))}
      </Card>
      <View style={{ gap: 8 }}>
        <Txt v="card" accessibilityRole="header" style={{ paddingHorizontal: 4 }}>{fullDay(picked)}</Txt>
        {list.length ? <Card pad={4}>{list.map(renderDay)}</Card> : <Txt v="bodySm" c="muted" style={{ paddingHorizontal: 4 }}>Nothing on this day</Txt>}
      </View>
    </>
  );
}

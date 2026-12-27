import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { faceFill, levelRgb } from '@web/features/attendance/skylinePaint';
import { termWindow } from '@web/features/attendance/skylineRules';
import { daysOff, rangeLabel, toLocalKey, VIEWS, yearOfDays } from '@web/features/attendance/skylineYear';
import BigSkyline, { emptyRgb } from '@/features/attendance/BigSkyline';
import { BySubject, NeedsAttention, SelectedDay } from '@/features/attendance/Cards';
import { DaysOffPanel, MovedPanel } from '@/features/attendance/DayPanels';
import { useAll, useNow } from '@/lib/data';
import { useSession } from '@/lib/session';
import { CALENDAR } from '@/lib/study';
import { alpha, rgbOf } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, EmptyState, Figure, ListRow, Row, ViewSwitch } from '@/ui/bits';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import Icon from '@/ui/Icon';
import PageHead from '@/ui/PageHead';
import Press from '@/ui/Press';
import Screen from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import Txt from '@/ui/Txt';

const CAMERAS = [['iso', 'box'], ['side', 'chart-column'], ['top', 'layout-grid']].map(([value, icon]) => ({ value, icon, label: VIEWS[value].label }));
const SCOPES = [{ value: 'term', label: 'Term' }, { value: 'year', label: 'Full year' }];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// The whole year in one small strip: a bar for each week, with the weeks of the big picture outlined.
function YearStrip({ all, win, outlined, marked }) {
  const t = useTheme();
  const max = Math.max(1, ...all.weekTotals);
  const at = (w) => `${(w / all.weeks) * 100}%`;
  return (
    <View style={{ gap: 6 }}>
      <Txt v="micro" c="muted" style={{ fontFamily: FONT.display, textTransform: 'uppercase', letterSpacing: 0.4 }}>{`Whole year${outlined ? ' · the term in view is outlined' : ''}`}</Txt>
      {marked ? <Row style={{ gap: 7 }}><View style={{ width: 12, height: 12, borderRadius: 3, borderWidth: 1.2, borderStyle: 'dashed', borderColor: alpha(t.c.ink, 0.5) }} /><Txt v="caption" c="muted" style={{ flex: 1 }}>Dashed days are marked off. Tap one to see which.</Txt></Row> : null}
      <View style={{ height: 32 }} accessible accessibilityRole="image" accessibilityLabel="Classes attended in each week of the year">
        {all.weekTotals.map((n, w) => <View key={w} style={{ position: 'absolute', bottom: 0, left: at(w), width: `${70 / all.weeks}%`, height: n ? `${Math.max(12, (n / max) * 100)}%` : 2, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: n ? t.c.brand : alpha(t.c.ink, 0.14) }} />)}
        {outlined ? <View style={{ position: 'absolute', top: 0, bottom: 0, left: at(win.start), width: at(win.end - win.start), borderRadius: 8, borderWidth: 2, borderColor: t.c.brand, backgroundColor: alpha(t.c.brand, 0.1) }} /> : null}
      </View>
      <View style={{ height: 15 }}>{all.ticks.filter((_, i) => i % 2 === 0).map((m) => <Txt key={m.w} v="micro" c="muted" maxFontSizeMultiplier={1.05} style={{ position: 'absolute', left: at(m.w), fontFamily: FONT.bold }}>{m.label}</Txt>)}</View>
    </View>
  );
}

// The website's Attendance skyline page.
export default function Attendance() {
  const t = useTheme();
  const now = useNow();
  const { user } = useSession();
  const thisYear = now.getFullYear();
  const [year, setYear] = useState(thisYear);
  const [picking, setPicking] = useState(false);
  const [view, setView] = useState('iso');
  const [scope, setScope] = useState('term');
  const [picked, setPicked] = useState(null); // a date; the busiest day until a tower is tapped
  const d = useAll({ overview: '/subject-attendance/overview', days: '/subject-attendance/all' }, { ...CALENDAR, exams: '/exams' }, { subjects: '/subjects' });
  const today = now.toDateString();
  const byDate = useMemo(() => Object.fromEntries((d.days || []).map((x) => [x.date, x])), [d.days]);
  const off = useMemo(() => daysOff(d.overrides || [], d.exams || []), [d.overrides, d.exams]);
  const all = useMemo(() => yearOfDays(byDate, off, year, new Date(today)), [byDate, off, year, today]);

  // Only years since the account was made.
  const since = Math.min(thisYear, new Date(user?.createdAt || now).getFullYear() || thisYear);
  const years = Array.from({ length: thisYear - since + 1 }, (_, i) => thisYear - i);
  const { stats } = all;
  const term = termWindow(all.weekHasClass);
  const july = all.ticks.find((m) => m.start.getMonth() === 6).w;
  const parts = scope === 'term' && stats.classDayCount ? [term] : [{ start: 0, end: july }, { start: july, end: all.weeks }]; // a full year is two pictures, so it needs no swipe
  const keys = all.cells.filter((c) => c.hasClass).map((c) => c.key);
  const busiest = stats.busiest.date ? toLocalKey(stats.busiest.date) : keys[keys.length - 1];
  const day = all.cells.find((c) => c.key === (picked || busiest)) || null;
  const overview = { ...d.overview, subjects: d.overview?.subjects || [] };
  const limit = overview.atRiskBelow || 75;

  return (
    <>
      <Screen logo tab="progress" data={d} loadingTiles={0} head={(
        <PageHead title="Attendance skyline" sub={`Every class day in ${year}. Taller means more classes attended.`} pose="calendar"
          aside={(
            <Press onPress={() => setPicking(true)} label={`Year ${year}. Change`} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
              <Clay fill="coral" shadow="clayBrand" radius={99} style={{ paddingVertical: 8, paddingHorizontal: 16 }}><Row style={{ gap: 6 }}><Txt v="label" c="onBrand">{year}</Txt><Icon name="chevron-down" size={14} c="onBrand" /></Row></Clay>
            </Press>
          )}>
          <ViewSwitch label="Viewpoint" value={view} options={CAMERAS} onChange={setView} />
        </PageHead>
      )}>
        {!overview.subjects.length ? (
          <Card>
            <EmptyState pose="timetable" title="No classes yet" text="Add your timetable to start tracking attendance" />
            <Button icon="scan-line" onPress={() => router.push('/scan')}>Scan timetable</Button>
          </Card>
        ) : (
          <>
            <Clay fill="blushFade" style={{ padding: 14, gap: 14 }}>
              <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <Row style={{ gap: 5 }} importantForAccessibility="no-hide-descendants">
                  <Txt v="micro" c="muted" style={{ fontFamily: FONT.bold }}>Fewer</Txt>
                  {[0, 1, 2, 3, 4].map((l) => <View key={l} style={{ width: 14, height: 14, borderRadius: 5, backgroundColor: faceFill(l ? levelRgb(rgbOf(t.c.brand), l) : emptyRgb(t), 1) }} />)}
                  <Txt v="micro" c="muted" style={{ fontFamily: FONT.bold }}>More</Txt>
                </Row>
                <ViewSwitch label="How much of the year" value={scope} options={SCOPES} onChange={setScope} />
              </Row>
              {parts.map((win) => <BigSkyline key={win.start} all={all} win={win} view={view} picked={day?.key} onPick={setPicked} label={`Attendance of ${year}: ${stats.total} classes attended on ${plural(stats.classDayCount, 'day')}`} />)}
              {stats.classDayCount ? <YearStrip all={all} win={term} outlined={scope === 'term'} marked={Object.keys(off).some((k) => k.startsWith(`${year}`))} />
                : <Txt v="bodySm" c="muted" center>{`Nothing marked in ${year}. Mark a class and your skyline starts to grow.`}</Txt>}
              <SelectedDay day={day} isBusiest={Boolean(day && stats.busiest.date && day.key === busiest)} year={year} keys={keys} onPick={setPicked} />
              <NeedsAttention subjects={overview.subjects} limit={limit} />
            </Clay>
            <Card style={{ gap: 14 }}>
              <Row style={{ gap: 12 }}>
                <Figure label={`Total ${year}`} value={stats.total} unit={stats.total === 1 ? 'class' : 'classes'} sub={`across ${plural(stats.classDayCount, 'class day')}`} c="brandInk" />
                <Figure label="Longest streak" value={stats.longest.len} unit={stats.longest.len === 1 ? 'day' : 'days'} sub={stats.longest.len ? rangeLabel(stats.longest.start, stats.longest.end) : 'None yet'} c="successInk" />
              </Row>
              <Row style={{ gap: 12 }}>
                <Figure label="Current streak" value={stats.current.len} unit={stats.current.len === 1 ? 'day' : 'days'} sub={stats.current.len ? rangeLabel(stats.current.start, stats.current.end) : 'Starts with your next class'} c="infoInk" />
                <Figure label="Busiest day" value={stats.busiest.attended} unit={stats.busiest.attended === 1 ? 'class' : 'classes'} sub={stats.busiest.date ? rangeLabel(stats.busiest.date, stats.busiest.date) : 'None yet'} c="warnInk" />
              </Row>
            </Card>
            <BySubject overview={overview} byDate={byDate} year={year} now={now} />
          </>
        )}
        <DaysOffPanel overrides={d.overrides} now={now} />
        <MovedPanel moves={d.moves} subjects={d.subjects} now={now} />
      </Screen>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Year">
        <View style={{ marginHorizontal: -12 }}>{years.map((y) => <ListRow key={y} title={String(y)} right={y === year ? <Icon name="check" c="brandInk" /> : null} onPress={() => { setYear(y); setPicked(null); setPicking(false); }} />)}</View>
      </Sheet>
    </>
  );
}

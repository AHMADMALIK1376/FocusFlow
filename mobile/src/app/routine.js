import React, { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { isDoneOn, setDoneOn, todayShort } from '@web/features/routine/routineDays';
import { fullDay, inLabel, nextUp, WEEK } from '@web/features/routine/routinePlan';
import { fmt12 } from '@web/features/schedule/todayClasses';
import ActivityWindow from '@/features/routine/ActivityWindow';
import DayRing, { useStateColour } from '@/features/routine/DayRing';
import RemoveWindow from '@/features/routine/RemoveWindow';
import { api, post } from '@/lib/api';
import { patchData, refresh, useData, useNow } from '@/lib/data';
import { minutesNow } from '@/lib/dates';
import { activitiesOn, canTick, dayCounts, lastDates, stateOn, tickDate, weeksInARow } from '@/lib/routine';
import { alpha, mix } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, Dot, EmptyState, Lines, Row } from '@/ui/bits';
import Button, { RoundButton } from '@/ui/Button';
import Clay from '@/ui/Clay';
import Folder, { FTxt } from '@/ui/Folder';
import Icon from '@/ui/Icon';
import PageHead from '@/ui/PageHead';
import Press from '@/ui/Press';
import Screen from '@/ui/Screen';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

const ROUTINES = '/routines';
const WEEKS = 8;
const activities = (n) => `${n} activit${n === 1 ? 'y' : 'ies'}`;
const STATE = { done: ['Done', 'success', 'successInk', 0.14], missed: ['Missed', 'focus', 'focusInk', 0.12], next: ['Upcoming', 'ink', 'mutedInk', 0.06] };

function Tag({ state, children }) {
  const t = useTheme();
  const [name, base, ink, amount] = STATE[state];
  return <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99, backgroundColor: mix(t.c[base], t.c.surface, amount) }}><Txt v="caption" c={ink} maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.bold }}>{children || name}</Txt></View>;
}

function DayTab({ on, icon, name, count, today, label, onPress }) {
  const t = useTheme();
  const ink = on ? 'onBrand' : 'ink';
  return (
    <Press onPress={onPress} label={label} selected={on} hitSlop={4}>
      <Clay fill={on ? 'coral' : 'surface'} shadow={on ? 'clayBrand' : 'neuSm'} radius={99} style={[{ minHeight: 36, paddingHorizontal: 13, justifyContent: 'center' }, today && !on && { borderWidth: 2, borderColor: t.c.ring }]}>
        <Row style={{ gap: 7 }}>
          {icon ? <Icon name={icon} size={14} c={ink} /> : null}
          <Txt v="label" c={ink} maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.displaySemi, fontSize: 13.5 }}>{name}</Txt>
          {count === undefined ? null : <Txt v="micro" c={on ? 'onBrand' : 'muted'} maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.bold }}>{count}</Txt>}
          {today ? <Txt v="micro" c={on ? 'onBrand' : 'brandInk'} maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.displaySemi, fontSize: 10 }}>TODAY</Txt> : null}
        </Row>
      </Clay>
    </Press>
  );
}

const Heading = ({ children, right }) => <Row style={{ justifyContent: 'space-between', gap: 10, marginBottom: 12, alignItems: 'baseline' }}><Txt v="card" accessibilityRole="header" style={{ flexShrink: 1 }}>{children}</Txt>{right ? <Txt v="caption" c="muted" style={{ flexShrink: 1, textAlign: 'right', fontFamily: FONT.bold }}>{right}</Txt> : null}</Row>;

function Timeline({ list, day, now, onEdit }) {
  const t = useTheme();
  const colour = useStateColour(day, now);
  const isToday = day === todayShort(now);
  const next = isToday ? nextUp(list, minutesNow(now)) : null;
  const mark = (text) => (
    <Row style={{ gap: 11, paddingVertical: 8 }}>
      <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: alpha(t.c.brand, 0.25), alignItems: 'center', justifyContent: 'center' }}><Dot color={t.c.brand} /></View>
      <Txt v="micro" c="brandInk" style={{ fontFamily: FONT.display, textTransform: 'uppercase', flexShrink: 1 }}>{text}</Txt>
      <View style={{ flex: 1, height: 1, backgroundColor: alpha(t.c.brand, 0.35) }} />
    </Row>
  );
  return (
    <Card>
      <Heading right={next ? `Next: ${next.task.activity} ${inLabel(next.minutesUntil)}` : null}>{`${fullDay(day)}'s timeline`}</Heading>
      {list.map((r, i) => {
        const state = stateOn(r, day, now);
        return (
          <React.Fragment key={r.id}>
            {next?.task === r ? mark(`Now · ${fmt12(`${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`)}`) : null}
            <Row style={{ gap: 11, alignItems: 'stretch' }}>
              <View style={{ width: 16, alignItems: 'center', paddingTop: 5 }}><Dot color={colour(r)} size={14} />{i < list.length - 1 ? <View style={{ width: 2, flex: 1, marginTop: 5, backgroundColor: alpha(t.c.ink, 0.1) }} /> : null}</View>
              <Row style={{ flex: 1, gap: 8, paddingBottom: i < list.length - 1 ? 14 : 0 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt v="caption" c="muted" style={{ fontFamily: FONT.bold }}>{fmt12(r.time)}</Txt>
                  <Txt v="label" c={state === 'missed' ? 'muted' : 'ink'} style={[{ fontFamily: FONT.displaySemi, fontSize: 15.5 }, state === 'missed' && { textDecorationLine: 'line-through' }]}>{r.activity}</Txt>
                </View>
                <Tag state={state} />
                {state === 'missed'
                  ? <View style={{ width: 38, alignItems: 'center' }} accessible accessibilityLabel="Missed days are locked"><Icon name="lock" size={15} c="focusInk" /></View>
                  : <RoundButton icon="pencil" label={`Edit ${r.activity}`} fill="surface2" c="muted" onPress={() => onEdit(r)} />}
              </Row>
            </Row>
          </React.Fragment>
        );
      })}
      {isToday && !next ? mark("Now, the day's done") : null}
    </Card>
  );
}

function Consistency({ list, day, now }) {
  const narrow = useWindowDimensions().width < 345; // then the squares go under the name
  const t = useTheme();
  const colour = useStateColour(day, now);
  const dates = lastDates(day, WEEKS, now);
  return (
    <Card>
      <Heading right={`Last ${WEEKS} ${fullDay(day)}s`}>Consistency</Heading>
      <Lines>
        {list.map((r) => {
          const run = weeksInARow(r, dates);
          const done = dates.filter((x) => r.completedDays?.includes(x)).length;
          return (
            <Row key={r.id} style={{ gap: 9, minHeight: 46, paddingVertical: 6 }} accessible accessibilityLabel={`${r.activity}, done on ${done} of the last ${WEEKS}`}>
              <Dot color={colour(r)} />
              <View style={{ flex: 1, minWidth: 0, flexDirection: narrow ? 'column' : 'row', alignItems: narrow ? 'flex-start' : 'center', gap: 6 }}>
                <Txt v="label" style={{ flex: narrow ? undefined : 1, fontFamily: FONT.displaySemi }}>{r.activity}</Txt>
                <Row style={{ gap: 4 }}>{dates.map((x) => <View key={x} style={{ width: 13, height: 13, borderRadius: 4, backgroundColor: r.completedDays?.includes(x) ? colour(r) : alpha(t.c.ink, 0.08) }} />)}</Row>
              </View>
              <Row style={{ width: 34, gap: 2, justifyContent: 'flex-end' }}>{run ? <><Icon name="flame" size={13} c="focusInk" /><Txt v="caption" c="focusInk" maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.bold }}>{`${run}w`}</Txt></> : <View style={{ width: 9, height: 2, borderRadius: 2, backgroundColor: t.c.muted }} />}</Row>
            </Row>
          );
        })}
      </Lines>
    </Card>
  );
}

function DayFolder({ list, day, now, onTap, onRemove, onAdd }) {
  const isToday = day === todayShort(now);
  const colour = useStateColour(day, now);
  const n = dayCounts(list, day, now);
  const t = useTheme();
  return (
    <Folder big color={t.c.brand} plain icon="calendar-days" label={`${fullDay(day)}${isToday ? ' · Today' : ''}`} badge={activities(list.length)} style={{ alignItems: 'center', gap: 12, paddingTop: 18, backgroundColor: mix(t.c.brand, t.c.surface, 0.05) }}>
      {list.length ? (
        <>
          <Row style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}><Tag state="done">{`${n.done} done`}</Tag><Tag state="missed">{`${n.missed} missed`}</Tag><Tag state="next">{`${n.next} to go`}</Tag></Row>
          <DayRing list={list} day={day} now={now} size={256} onTap={onTap} />
          <Row style={{ flexWrap: 'wrap', justifyContent: 'center', columnGap: 16 }}>
            {list.map((r) => (
              <Press key={r.id} onPress={() => onTap(r)} role="checkbox" checked={isDoneOn(r, day, now)} disabled={!canTick(r, day, now)} label={`${r.activity}, done`} style={{ opacity: 1 }}>
                <Row style={{ gap: 7, minHeight: 32 }}><Dot color={colour(r)} size={11} /><Txt v="label" style={{ flexShrink: 1, fontFamily: FONT.displaySemi }}>{r.activity}</Txt></Row>
              </Press>
            ))}
          </Row>
          <Row style={{ gap: 8, alignSelf: 'stretch' }}>
            <View style={{ width: 38 }} />
            <Txt v="caption" c="muted" center style={{ flex: 1, fontFamily: FONT.bold }}>{day === todayShort(now) ? 'Tap a slice to tick it off, tap again to undo' : 'A slice can be ticked on its own day'}</Txt>
            <RoundButton icon="trash-2" label={`Remove something from ${fullDay(day)}`} onPress={onRemove} />
          </Row>
        </>
      ) : (
        <>
          <EmptyState compact pose="sleepy" title={`Nothing on ${fullDay(day)} yet`} />
          <Button size="md" icon="plus" onPress={onAdd}>Add activity</Button>
        </>
      )}
    </Folder>
  );
}

function WeekDay({ list, day, now, onOpen, onRemove }) {
  const today = day === todayShort(now);
  const colour = useStateColour(day, now);
  const n = dayCounts(list, day, now);
  return (
    <Folder tone={today ? 'coral' : 'neutral'} plain={today} icon="calendar-days" label={`${fullDay(day)}${today ? ' · Today' : ''}`} badge={String(list.length)} onPress={onOpen} name={`Open ${fullDay(day)}, ${activities(list.length)}`} row>
      <DayRing list={list} day={day} now={now} size={104} amount={0.1} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <FTxt style={{ fontFamily: FONT.bold }}>{`${n.done}/${list.length} done${n.missed ? ` · ${n.missed} missed` : ''}`}</FTxt>
        {list.slice(0, 3).map((r) => <Row key={r.id} style={{ gap: 6, alignItems: 'flex-start' }}><View style={{ paddingTop: 6 }}><Dot color={colour(r)} size={8} /></View><Txt v="label" style={{ flex: 1, fontFamily: FONT.displaySemi }}>{r.activity}<Txt v="micro" c="muted">{`  ${fmt12(r.time)}`}</Txt></Txt></Row>)}
        {list.length > 3 ? <FTxt>{`+${list.length - 3} more`}</FTxt> : null}
      </View>
      <View style={{ alignSelf: 'flex-end' }}><RoundButton icon="trash-2" size={34} label={`Remove something from ${fullDay(day)}`} onPress={onRemove} /></View>
    </Folder>
  );
}

export default function Routine() {
  const now = useNow();
  const toast = useToast();
  const d = useData(ROUTINES);
  const today = todayShort(now);
  const [picked, setPicked] = useState(null); // a day, 'week', or null for today
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null); // { activity, day }
  const day = picked || today;
  const week = day === 'week';
  const routines = d.data || [];
  const list = activitiesOn(routines, day);

  // Ticks at once, and unticks if the server did not get it. The server only flips, so it is asked what it has first.
  const toggle = async (r) => {
    if (!canTick(r, day, now)) return;
    const date = tickDate(day, now);
    const want = !isDoneOn(r, day, now);
    const show = (on) => patchData(ROUTINES, (all) => all.map((x) => (x.id === r.id ? setDoneOn(x, date, on) : x)));
    show(want);
    try {
      const fresh = (await api(ROUTINES)).find((x) => x.id === r.id);
      if (fresh && (fresh.completedDays || []).includes(date) !== want) await post(`/routines/${r.id}/complete`, { date });
      refresh();
    } catch (e) { show(!want); toast(e.message, { tone: 'focus' }); }
  };

  return (
    <>
      <Screen logo tab="progress" data={d} head={(
        <PageHead back title="Daily" accent="Routine" sub="The things you do every week, one day at a time. Tap a slice when it is done." pose="habit">
          <Button kind="neu" size="sm" icon="scan-line" onPress={() => router.push('/scan?kind=timetable')}>Import timetable</Button>
          <Button size="sm" icon="plus" onPress={() => setAdding(true)}>Add activity</Button>
        </PageHead>
      )}>
        {!routines.length ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: 4 }}>
            <EmptyState pose="habit" title="No routine yet" text="Add what you do every day, like a walk, prayer or revision, and tick it off" />
            <Button icon="plus" onPress={() => setAdding(true)}>Add an activity</Button>
          </View>
        ) : (
          <>
            <Row style={{ flexWrap: 'wrap', gap: 8 }}>
              <DayTab icon="calendar-days" name="Whole week" label="Whole week" on={week} onPress={() => setPicked('week')} />
              {WEEK.map((x) => { const n = activitiesOn(routines, x).length; return <DayTab key={x} name={x} count={n} today={x === today} on={x === day} label={`${fullDay(x)}${x === today ? ', today' : ''}, ${activities(n)}`} onPress={() => setPicked(x)} />; })}
            </Row>
            {week ? WEEK.map((x) => { const of = activitiesOn(routines, x); return of.length ? <WeekDay key={x} list={of} day={x} now={now} onOpen={() => setPicked(x)} onRemove={() => setRemoving({ activity: of[0], day: x })} /> : null; }) : (
              <>
                <DayFolder list={list} day={day} now={now} onTap={toggle} onAdd={() => setAdding(true)} onRemove={() => setRemoving({ activity: list[0], day })} />
                {list.length ? <Timeline list={list} day={day} now={now} onEdit={setEditing} /> : null}
                {list.length ? <Consistency list={list} day={day} now={now} /> : null}
              </>
            )}
          </>
        )}
      </Screen>
      {adding ? <ActivityWindow day={week ? today : day} routines={routines} onClose={() => setAdding(false)} /> : null}
      {editing ? <ActivityWindow old={editing} onClose={() => setEditing(null)} onDelete={() => { setRemoving({ activity: editing, day }); setEditing(null); }} /> : null}
      {removing ? <RemoveWindow {...removing} list={activitiesOn(routines, removing.day)} count={routines.length} onClose={() => setRemoving(null)} /> : null}
    </>
  );
}

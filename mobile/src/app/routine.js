import React, { useState } from 'react';
import { View } from 'react-native';
import { isDoneOn, setDoneOn, todayShort } from '@web/features/routine/routineDays';
import { DAY_PRESETS, daysLabel, fullDay, inLabel, nextUp, orderDays, ROUTINE_COLORS, sameDays, unusedColor, WEEK } from '@web/features/routine/routinePlan';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { api, del, post, put } from '@/lib/api';
import { patchData, refresh, useAction, useData, useNow } from '@/lib/data';
import { minutesNow } from '@/lib/dates';
import { activitiesOn, canTick, colourOn, routineBody, tickDate } from '@/lib/routine';
import { Card, CheckDot, Dot, EmptyState, Flo, Lines, Pill, PillRow, Row } from '@/ui/bits';
import Button, { IconButton } from '@/ui/Button';
import Clay from '@/ui/Clay';
import ColourPick from '@/ui/ColourPick';
import { Field, TimeField } from '@/ui/Field';
import Press from '@/ui/Press';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import { ConfirmDelete, Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

const ROUTINES = '/routines';
const COLOURS = ROUTINE_COLORS.map((c) => ({ name: c.name, hex: c.color }));

function ActivitySheet({ item, day, routines, onClose }) {
  const toast = useToast();
  const old = item !== 'new' ? item : null;
  const [activity, setActivity] = useState(old?.activity || '');
  const [time, setTime] = useState(old?.time || '');
  const [days, setDays] = useState(() => (old ? orderDays(old.repeatOn) : [day]));
  const [colour, setColour] = useState(() => (old ? colourOn(old, old.repeatOn?.[0]) : unusedColor(routines)));
  const [deleting, setDeleting] = useState(false);
  const save = useAction(async () => {
    if (!activity.trim()) throw new Error('Type a name for the activity');
    if (!time) throw new Error('Pick a time');
    if (!days.length) throw new Error('Pick at least one day');
    const body = routineBody({ activity, time, days, colour }, old);
    if (old) await put(`/routines/${old.id}`, body); else await post('/routines', body);
    onClose();
    refresh();
    toast(old ? 'Activity saved' : 'Activity added');
  });
  const remove = useAction(async () => { await del(`/routines/${old.id}`); onClose(); refresh(); toast('Activity deleted'); });
  return (
    <>
      <Sheet open={!deleting} onClose={onClose} title={old ? 'Edit activity' : 'New activity'}>
        <View style={{ gap: 16 }}>
          <Field grow label="Activity" placeholder="e.g. Morning walk" value={activity} onChangeText={setActivity} maxLength={100} />
          <TimeField label="Time" value={time} onChange={setTime} />
          <View style={{ gap: 8 }}>
            <Txt v="label">Days</Txt>
            <Row style={{ flexWrap: 'wrap', gap: 8 }}>
              {Object.entries(DAY_PRESETS).map(([label, set]) => <Pill key={label} active={sameDays(days, set)} onPress={() => setDays(set)}>{label}</Pill>)}
              {WEEK.map((d) => <Pill key={d} label={fullDay(d)} active={days.includes(d)} onPress={() => setDays((x) => orderDays(x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))}>{d}</Pill>)}
            </Row>
          </View>
          <ColourPick value={colour} options={COLOURS} onChange={setColour} />
          {save.error ? <Txt v="label" c="focusInk" accessibilityLiveRegion="polite">{save.error}</Txt> : null}
          <Button icon={old ? undefined : 'plus'} onPress={() => save.run()} busy={save.busy}>{old ? 'Save' : 'Add activity'}</Button>
          {old ? <Button kind="ghost" size="md" icon="trash-2" ink="danger" onPress={() => setDeleting(true)}>Delete activity</Button> : null}
        </View>
      </Sheet>
      {old ? <ConfirmDelete open={deleting} onClose={() => setDeleting(false)} title={`Delete ${old.activity}?`} text={`It goes from every day it is on: ${daysLabel(old.repeatOn)}. This cannot be undone.`} onConfirm={() => remove.run()} busy={remove.busy} error={remove.error} /> : null}
    </>
  );
}

export default function Routine() {
  const now = useNow();
  const toast = useToast();
  const d = useData(ROUTINES);
  const today = todayShort(now);
  const [picked, setPicked] = useState(null);
  const [sheet, setSheet] = useState(null);
  const day = picked || today;
  const routines = d.data || [];
  const list = activitiesOn(routines, day);
  const done = list.filter((r) => isDoneOn(r, day, now)).length;
  const next = nextUp(activitiesOn(routines, today).filter((r) => !isDoneOn(r, today, now)), minutesNow(now));

  // Ticks at once, and unticks if the server did not get it. The server only flips, so it is asked what it has first.
  const toggle = async (r) => {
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
      <Screen tab="progress" data={d} head={<View style={{ gap: 20 }}><TopBar /><BackHeader title="Daily routine" right={<IconButton icon="plus" label="Add an activity" onPress={() => setSheet('new')} />} /></View>}>
        {!routines.length ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: 4 }}>
            <EmptyState pose="habit" title="No routine yet" text="Add what you do every day, like a walk, prayer or revision, and tick it off" />
            <Button icon="plus" onPress={() => setSheet('new')}>Add an activity</Button>
          </View>
        ) : (
          <>
            <Clay fill="sun" style={{ padding: 20 }}>
              <Row style={{ justifyContent: 'space-between', gap: 12 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt v="overline" c="onSun" style={{ textTransform: 'uppercase' }}>{next ? `Next ${inLabel(next.minutesUntil)}` : 'Today'}</Txt>
                  <Txt v="card" c="onSun" style={{ fontSize: 20, lineHeight: 26 }}>{next ? next.task.activity : 'Nothing left for today'}</Txt>
                  {next ? <Txt v="bodySm" c="onSun">{fmt12(next.task.time)}</Txt> : null}
                </View>
                <Flo pose="habit" size={76} />
              </Row>
            </Clay>
            <View style={{ marginVertical: -6 }}>
              <PillRow>{WEEK.map((x) => <Pill key={x} label={fullDay(x)} active={x === day} onPress={() => setPicked(x)}>{x === today ? 'Today' : x}</Pill>)}</PillRow>
            </View>
            <Section title={fullDay(day)} small right={list.length ? <Txt v="bodySm" c="muted">{`${done} of ${list.length} done`}</Txt> : null}>
              {list.length ? (
                <Card pad={8}>
                  <Lines>
                    {list.map((r) => (
                      <Row key={r.id} style={{ gap: 12, padding: 8, minHeight: 60 }}>
                        <Dot color={colourOn(r, day)} size={12} />
                        <Press onPress={() => setSheet(r)} label={`${r.activity}, ${fmt12(r.time)}. Edit`} style={{ flex: 1, minWidth: 0, paddingVertical: 4 }}>
                          <Txt v="label" style={{ fontSize: 15 }}>{r.activity}</Txt>
                          <Txt v="caption" c="muted">{`${fmt12(r.time)} · ${daysLabel(r.repeatOn)}`}</Txt>
                        </Press>
                        {canTick(r, day, now) ? <CheckDot on={isDoneOn(r, day, now)} label={`${r.activity}, done`} onPress={() => toggle(r)} /> : null}
                      </Row>
                    ))}
                  </Lines>
                </Card>
              ) : <EmptyState compact pose="sleepy" title="Nothing on this day" text="Tap plus to add an activity" />}
            </Section>
          </>
        )}
      </Screen>
      {sheet ? <ActivitySheet item={sheet} day={day} routines={routines} onClose={() => setSheet(null)} /> : null}
    </>
  );
}

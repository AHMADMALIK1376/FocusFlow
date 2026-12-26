import React, { useState } from 'react';
import { View } from 'react-native';
import { api, del, post, put } from '@/lib/api';
import { patchData, refresh, useAction, useAll, useNow } from '@/lib/data';
import { ymd } from '@/lib/dates';
import { habitStats, habitWeek, studyStreak } from '@/lib/study';
import { Card, CheckDot, EmptyState, Flo, Lines, Row } from '@/ui/bits';
import Bars from '@/ui/Bars';
import Button, { IconButton } from '@/ui/Button';
import Clay from '@/ui/Clay';
import { Field } from '@/ui/Field';
import Press from '@/ui/Press';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import { Part } from '@/ui/Status';
import { ConfirmDelete, Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

function HabitSheet({ habit, onClose }) {
  const toast = useToast();
  const old = habit !== 'new' ? habit : null;
  const [name, setName] = useState(old?.name || '');
  const [deleting, setDeleting] = useState(false);
  const save = useAction(async () => {
    if (!name.trim()) throw new Error('Type a name for the habit');
    if (old) await put(`/habits/${old.id}`, { name: name.trim() }); else await post('/habits', { name: name.trim(), color: 'brand' });
    onClose();
    refresh();
    toast(old ? 'Habit renamed' : 'Habit added');
  });
  const remove = useAction(async () => { await del(`/habits/${old.id}`); onClose(); refresh(); toast('Habit deleted'); });
  return (
    <>
      <Sheet open={!deleting} onClose={onClose} title={old ? 'Edit habit' : 'New habit'}>
        <View style={{ gap: 16 }}>
          <Field grow label="Habit name" placeholder="Revise notes daily" value={name} onChangeText={setName} maxLength={80} error={save.error} autoFocus={!old} />
          <Button icon={old ? undefined : 'plus'} onPress={save.run} busy={save.busy}>{old ? 'Save' : 'Add habit'}</Button>
          {old ? <Button kind="ghost" size="md" icon="trash-2" ink="danger" onPress={() => setDeleting(true)}>Delete habit</Button> : null}
        </View>
      </Sheet>
      {old ? <ConfirmDelete open={deleting} onClose={() => setDeleting(false)} title={`Delete ${old.name}?`} text="Its history goes with it. This cannot be undone." onConfirm={remove.run} busy={remove.busy} error={remove.error} /> : null}
    </>
  );
}

export default function Habits() {
  const now = useNow();
  const toast = useToast();
  const [sheet, setSheet] = useState(null);
  const d = useAll({ habits: '/habits' }, {}, { focus: '/focus/sessions' });
  const today = ymd(now);
  const streak = studyStreak(d.focus, now);
  const habits = d.habits || [];
  const week = habitWeek(habits, now);
  const most = Math.max(1, ...week.map((x) => x.count));

  // Ticks at once, and unticks if the server did not get it.
  // The server can only flip a tick, and this may be a saved copy, so look at its own first.
  const flip = (id) => patchData('/habits', (list) => list.map((h) => { if (h.id !== id) return h; const log = { ...h.log }; if (log[today]) delete log[today]; else log[today] = true; return { ...h, log }; }));
  const toggle = async (h) => {
    const want = !h.log?.[today];
    flip(h.id);
    try {
      const fresh = (await api('/habits')).find((x) => x.id === h.id);
      if (fresh && Boolean(fresh.log?.[today]) !== want) await post(`/habits/${h.id}/toggle`, { day: today });
      refresh();
    } catch (e) { flip(h.id); toast(e.message, { tone: 'focus' }); }
  };

  return (
    <>
      <Screen tab="progress" data={d} loadingTiles={0} head={<View style={{ gap: 20 }}><TopBar /><BackHeader title="Study streaks" right={<IconButton icon="plus" label="Add a habit" onPress={() => setSheet('new')} />} /></View>}>
        <Part of={d.late.focus}><Clay fill="sun" style={{ padding: 20 }}>
          <Row style={{ justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Txt v="stat" c="onSun" style={{ fontSize: 30, lineHeight: 38 }}>{streak.current ? `${streak.current} day streak` : 'Fresh start today'}</Txt>
              <Txt v="bodySm" c="onSun">{streak.best ? `Best ${streak.best}` : 'One focus session begins a streak'}</Txt>
            </View>
            <Flo pose="habit" size={88} />
          </Row>
        </Clay></Part>
        {!habits.length ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: 4 }}>
            <EmptyState pose="habit" title="No habits tracked yet" text="Add a habit to get started" />
            <Button icon="plus" onPress={() => setSheet('new')}>Add a habit</Button>
          </View>
        ) : (
          <>
            <Section title="This week">
              <Card tone="sage"><Bars height={150} barWidth={34} radius={12} fill="sageMid" amount={0.85} items={week.map((x) => ({ key: x.key, label: x.label, value: (x.count / most) * 100, text: String(x.count) }))} label={`Habits done each day: ${week.map((x) => `${x.label} ${x.count}`).join(', ')}`} /></Card>
            </Section>
            <Section title="Habits">
              <Card pad={8}>
                <Lines>
                  {habits.map((h) => {
                    const s = habitStats(h, now);
                    return (
                      <Row key={h.id} style={{ gap: 12, paddingVertical: 12, paddingHorizontal: 8 }}>
                        <Press onPress={() => setSheet(h)} label={`${h.name}, ${s.current} day streak. Edit`} style={{ flex: 1, minWidth: 0 }}>
                          <Txt v="label" style={{ fontSize: 15 }}>{h.name}</Txt>
                          <Txt v="caption" c="muted">{s.current ? `${s.current} day streak` : 'Fresh start today'}</Txt>
                          <Row style={{ gap: 6, marginTop: 6 }}>{s.last7.map((on, i) => <Clay key={i} fill={on ? 'sageBtn' : 'surface2'} shadow={on ? 'neuSm' : 'neuInset'} radius={8} style={{ width: 16, height: 16 }} />)}</Row>
                        </Press>
                        <CheckDot on={s.done} label={`${h.name}, done today`} onPress={() => toggle(h)} />
                      </Row>
                    );
                  })}
                </Lines>
              </Card>
            </Section>
          </>
        )}
      </Screen>
      {sheet ? <HabitSheet habit={sheet} onClose={() => setSheet(null)} /> : null}
    </>
  );
}

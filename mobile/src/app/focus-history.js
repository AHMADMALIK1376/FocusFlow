import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { focusStats, groupByDay } from '@web/features/focus/focusStats';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { del } from '@/lib/api';
import { refresh, useAction, useAll, useNow } from '@/lib/data';
import { hoursMinutes, nearDay } from '@/lib/dates';
import { colourOf, focusBySubject, shortName } from '@/lib/study';
import Bars from '@/ui/Bars';
import { Card, Dot, EmptyState, ListRow, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import { ConfirmDelete } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

const minutesOf = (s) => Math.max(1, Math.round((Number(s.actualDoneSeconds) || 0) / 60));
const timeOf = (s) => { const d = new Date(s.startTime || s.endTime); return Number.isNaN(d.getTime()) ? '' : fmt12(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`); };

export default function FocusHistory() {
  const now = useNow();
  const toast = useToast();
  const d = useAll({ sessions: '/focus/sessions', subjects: '/subjects' });
  const [days, setDays] = useState(10); // days shown; a long history is not drawn all at once
  const [clearing, setClearing] = useState(false);
  const clear = useAction(async () => { await del('/focus/sessions'); setClearing(false); refresh(); toast('History cleared'); });
  const sessions = d.sessions || [];
  const bars = focusBySubject(sessions, d.subjects, now).slice(0, 4);
  const again = (s) => router.navigate({ pathname: '/focus', params: { task: s.activityName, minutes: Math.max(1, Math.round((Number(s.durationSetSeconds) || 1500) / 60)) } });

  return (
    <>
      <Screen tab="progress" data={d} loadingTiles={0} head={<View style={{ gap: 20 }}><TopBar /><BackHeader title="Focus history" /></View>}>
        {!sessions.length ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: 4 }}>
            <EmptyState pose="focus" title="No sessions yet" text="Start the timer to log your first session" />
            <Button icon="play" onPress={() => router.navigate('/focus')}>Start focus</Button>
          </View>
        ) : (
          <>
            <View>
              <Txt v="stat" style={{ fontSize: 40, lineHeight: 48 }}>{hoursMinutes(focusStats(sessions, now).weekSeconds)}</Txt>
              <Txt>this week</Txt>
            </View>
            {bars.length ? (
              <Card pad={20}>
                <View style={{ gap: 20 }}>
                  <Txt v="card">Hours by subject</Txt>
                  <Bars height={170} barWidth={48} radius={16} items={bars.map((b) => ({ key: b.name, label: shortName(b.name), color: b.color, value: (b.seconds / bars[0].seconds) * 100, text: hoursMinutes(b.seconds) }))}
                    label={bars.map((b) => `${b.name}: ${hoursMinutes(b.seconds)}`).join(', ')} />
                </View>
              </Card>
            ) : null}
            {groupByDay(sessions, now).slice(0, days).map((g) => (
              <Section key={g.key} title={g.key === 'unknown' ? 'Earlier' : nearDay(g.key, now)}>
                <Card pad={12} tone={g.label === 'Yesterday' ? 'blush' : 'plain'}>
                  {g.items.map((s) => (
                    <ListRow key={s.id} title={<Row style={{ gap: 8 }}><Dot color={colourOf(s.activityName, d.subjects)} /><Txt v="label" numberOfLines={1} style={{ fontSize: 15, flexShrink: 1 }}>{s.activityName}</Txt></Row>}
                      sub={[`${minutesOf(s)} min`, timeOf(s)].filter(Boolean).join(' · ')}
                      right={<Button kind="neu" size="sm" icon="rotate-ccw" label={`Repeat ${s.activityName}`} onPress={() => again(s)}>Repeat</Button>} />
                  ))}
                </Card>
              </Section>
            ))}
            {groupByDay(sessions, now).length > days ? <Button kind="neu" size="md" onPress={() => setDays(days + 20)}>Show older</Button> : null}
            <Button kind="ghost" size="md" icon="trash-2" onPress={() => setClearing(true)}>Clear history</Button>
          </>
        )}
      </Screen>
      <ConfirmDelete open={clearing} onClose={() => setClearing(false)} title="Clear your focus history?" text="Every session is deleted, and your study streak starts again. This cannot be undone." confirm="Clear" onConfirm={clear.run} busy={clear.busy} error={clear.error} />
    </>
  );
}

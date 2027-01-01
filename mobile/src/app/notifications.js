import React, { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { byDay, emptyText, inTab, NOT_READY, TABS, tabCounts } from '@web/features/notifications/inboxLogic';
import InboxRow from '@/features/InboxRow';
import { useData, useNow } from '@/lib/data';
import { answer, appPage, readAll, setRead } from '@/lib/inbox';
import { Card, EmptyState, Row, Segments } from '@/ui/bits';
import Folder from '@/ui/Folder';
import { ActionLink } from '@/ui/HeadActions';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen, { BackHeader } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

// Every reminder FocusFlow sent, in folders by day, with an All / Unread / Read switch.
export default function Notifications() {
  const now = useNow();
  const toast = useToast();
  const narrow = useWindowDimensions().width < 350; // the title has to stay in one piece
  const d = useData('/notify/inbox');
  const [tab, setTab] = useState('All');
  const items = d.data?.items || [];
  const counts = tabCounts(items);
  const days = byDay(inTab(items, tab), now);
  const empty = d.data?.ready === false ? NOT_READY : emptyText(tab, items.length);

  const sorry = (e) => toast(e.message, { tone: 'focus' });
  const open = (n) => {
    if (!n.read) setRead(n.id, true).catch(sorry);
    router.navigate(appPage(n.url));
  };
  const flip = (n) => setRead(n.id, !n.read).catch(sorry);
  const reply = (n, a) => answer(n.id, a).then(() => toast(`Saved: ${a.title}`)).catch(sorry);

  return (
    <Screen logo tab="index" gap={16} data={d} loadingTiles={0} head={<BackHeader title="Notifications" right={counts.Unread ? <ActionLink icon={narrow ? null : 'check'} label={narrow ? 'Read all' : 'Mark all read'} name="Mark all read" onPress={() => readAll().catch(sorry)} /> : null} />}>
      <Segments label="Show" value={tab} onChange={setTab} options={TABS.map((x) => ({ value: x, label: x, count: counts[x] }))} />
      {days.map((day) => (
        <Folder key={day.name} plain tone={day.name === 'Today' ? 'coral' : 'neutral'} icon="calendar-days" label={day.name} badge={day.unread ? `${day.unread} unread` : null} chip style={{ paddingHorizontal: 8, paddingTop: 6, paddingBottom: 6, gap: 4 }}>
          {day.items.map((n) => <InboxRow key={n.id} n={n} now={now} onOpen={open} onRead={flip} onAnswer={reply} />)}
        </Folder>
      ))}
      {days.length ? null : <Card><EmptyState pose="happy" title={empty.title} text={empty.text} /></Card>}
      <View style={{ alignItems: 'center' }}>
        <Press onPress={() => router.push('/settings/reminders')} label="Choose your reminders" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Row style={{ gap: 8 }}><Icon name="settings" size={16} c="brandInk" /><Txt v="label" c="brandInk" style={{ fontSize: 13 }}>Choose your reminders</Txt></Row>
        </Press>
      </View>
    </Screen>
  );
}

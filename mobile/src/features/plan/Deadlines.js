import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { api, put } from '@/lib/api';
import { useAction } from '@/lib/data';
import { countdown, countdownShort, daysUntil, fullDay, nearDay } from '@/lib/dates';
import { afterChange } from '@/lib/save';
import { deadlines, FILTERS, itemTitle, minutesText, nextDeadline, roomText, TYPE_TONE } from '@/lib/study';
import { Badge, Card, Dot, EmptyState, ListRow, Pill, PillRow, Row, Flo } from '@/ui/bits';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import { Grid2 } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';
import Empty from './Empty';
import Month from './Month';

const typeOf = (x) => (x.kind === 'assignment' ? 'Submission' : x.type);

function Item({ x, now, late, onPress }) {
  return (
    <ListRow label={`${x.title}, ${x.subjectName || typeOf(x)}, ${countdown(x.date, now)}`} onPress={onPress} value={countdownShort(x.date, now)}
      title={(
        <View style={{ gap: 3 }}>
          <Row style={{ gap: 8, flexWrap: 'wrap' }}>{late ? <Badge tone="focus" icon="triangle-alert">Overdue</Badge> : null}<Badge tone={(!late && TYPE_TONE[x.type]) || 'muted'}>{typeOf(x)}</Badge></Row>
          <Txt v="label" style={{ fontSize: 15 }}>{x.title}</Txt>
        </View>
      )}
      subNode={x.subjectName ? <Row style={{ gap: 6 }}><Dot color={x.subjectColor} /><Txt v="caption" c="muted" style={{ flex: 1 }}>{x.subjectName}</Txt></Row> : null} />
  );
}

// X6: everything about one exam or deadline.
export function DeadlineSheet({ item, now, onClose }) {
  const toast = useToast();
  // The server can only flip it, and this screen may show a saved copy, so look first.
  const setDone = async (id, isDone) => {
    const fresh = (await api('/exams')).find((e) => e.id === id);
    if (fresh && fresh.isDone !== isDone) await put(`/exams/${id}/toggle`);
  };
  const done = useAction(async () => {
    const { id } = item;
    await setDone(id, true);
    onClose();
    afterChange();
    toast('Marked as done', { action: 'Undo', onAction: () => setDone(id, false).then(afterChange).catch((e) => toast(e.message, { tone: 'focus' })) });
  });
  const x = item || {};
  return (
    <Sheet open={item} onClose={onClose} title="Deadline">
      {item ? (
        <View style={{ gap: 16 }}>
          <View style={{ gap: 8 }}>
            <Badge tone={TYPE_TONE[x.type]}>{x.type}</Badge>
            <Txt v="title" style={{ fontSize: 22, lineHeight: 28 }}>{itemTitle(x)}</Txt>
            <Txt v="stat" style={{ fontSize: 32, lineHeight: 40 }}>{countdown(x.date, now)}</Txt>
          </View>
          <View style={{ gap: 4, marginHorizontal: -12 }}>
            <ListRow icon="calendar-days" title={fullDay(x.date)} />
            {x.time ? <ListRow icon="clock" title={fmt12(x.time)} sub={x.duration ? minutesText(Number(x.duration)) : undefined} /> : null}
            {x.location ? <ListRow icon="school" title={roomText(x.location)} /> : null}
            {x.subjectId ? <ListRow tile={<Dot color={x.subjectColor} size={12} />} iconFill="surface2" title={x.subjectName} sub="Open subject" chevron onPress={() => { onClose(); router.push(`/subject/${x.subjectId}`); }} /> : null}
          </View>
          {x.notes ? <View style={{ gap: 4 }}><Txt v="label">Notes</Txt><Txt v="bodySm">{x.notes}</Txt></View> : null}
          {done.error ? <Txt v="label" c="focusInk">{done.error}</Txt> : null}
          <Grid2>
            <Button kind="soft" size="md" tight icon="check" onPress={done.run} busy={done.busy}>Mark done</Button>
            <Button kind="neu" size="md" tight icon="pencil" onPress={() => { onClose(); router.push(`/deadline?id=${x.id}`); }}>Edit</Button>
          </Grid2>
        </View>
      ) : null}
    </Sheet>
  );
}

export default function Deadlines({ exams, assignments, now, open, onOpen, onClose }) {
  const [filter, setFilter] = useState('all');
  const [month, setMonth] = useState(false);
  const all = deadlines(exams, assignments);
  const show = (x) => (x.kind === 'exam' ? onOpen(x.key) : router.push(`/assignment?id=${x.id}`));
  const sheet = <DeadlineSheet item={all.find((x) => x.key === open && x.kind === 'exam')} now={now} onClose={onClose} />;
  if (!all.length) return <Empty pose="calendar" title="Nothing scheduled" text="Add an exam, quiz or deadline to get started" scan="Scan date sheet" kind="exams" add="Add" href="/deadline" />;

  const next = nextDeadline(all, now);
  const list = all.filter((x) => FILTERS.find((f) => f.id === filter).has(typeOf(x)));
  const late = list.filter((x) => daysUntil(x.date, now) < 0);
  const coming = list.filter((x) => daysUntil(x.date, now) >= 0);
  return (
    <>
      {next ? (
        <Card tone="coral" pad={20} onPress={() => show(next)} label={`Next up: ${itemTitle(next)}, ${countdown(next.date, now)}`}>
          <View style={{ gap: 4, paddingRight: 64 }}>
            <Txt v="overline" c="onBrand" style={{ textTransform: 'uppercase' }}>Next up</Txt>
            <Txt v="card" c="onBrand" style={{ fontSize: 20, lineHeight: 26 }}>{itemTitle(next)}</Txt>
            <Txt v="stat" c="onBrand" style={{ fontSize: 32, lineHeight: 40 }}>{countdown(next.date, now)}</Txt>
            <Txt v="bodySm" c="onBrand">{[nearDay(next.date, now), fmt12(next.time), roomText(next.location)].filter(Boolean).join(' · ')}</Txt>
          </View>
          <Clay fill="surface" shadow="neuSm" radius={32} style={{ position: 'absolute', right: 16, bottom: 16, width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}><Flo pose="deadline" size={50} /></Clay>
        </Card>
      ) : null}
      <Button kind="neu" size="md" icon={month ? 'list-checks' : 'calendar-days'} onPress={() => setMonth((x) => !x)}>{month ? 'Show as a list' : 'Show the calendar'}</Button>
      <View style={{ marginVertical: -6 }}>
        <PillRow>{FILTERS.map((f) => <Pill key={f.id} active={f.id === filter} onPress={() => setFilter(f.id)}>{f.label}</Pill>)}</PillRow>
      </View>
      {month ? <Month items={list} now={now} renderDay={(x) => <Item key={x.key} x={x} now={now} late={daysUntil(x.date, now) < 0} onPress={() => show(x)} />} /> : null}
      {!month && late.length ? <Card tone="blush" pad={4}>{late.map((x) => <Item key={x.key} x={x} now={now} late onPress={() => show(x)} />)}</Card> : null}
      {!month && coming.length ? <Card pad={4}>{coming.map((x) => <Item key={x.key} x={x} now={now} onPress={() => show(x)} />)}</Card> : null}
      {!month && !list.length ? <EmptyState compact pose="happy" title="None of these" text="Pick another filter, or tap plus to add one" /> : null}
      {sheet}
    </>
  );
}

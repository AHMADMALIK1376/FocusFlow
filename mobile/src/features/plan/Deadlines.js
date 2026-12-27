import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { groupExams } from '@web/features/exams/examsLogic';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { api, put } from '@/lib/api';
import { useAction } from '@/lib/data';
import { countdown, fullDay } from '@/lib/dates';
import { afterChange } from '@/lib/save';
import { itemTitle, minutesText, roomText, TYPE_TONE } from '@/lib/study';
import { useTickExam } from '@/lib/tick';
import { FONT } from '@/theme/tokens';
import { Badge, Card, Dot, EmptyState, ListRow, Row, ViewSwitch } from '@/ui/bits';
import Button from '@/ui/Button';
import Folder from '@/ui/Folder';
import { Grid2 } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';
import useRemove from '@/ui/useRemove';
import ComingUp from './ComingUp';
import ExamItem from './ExamItem';
import Month from './Month';

const SECTIONS = [['overdue', 'Overdue', 'danger', 'triangle-alert'], ['today', 'Today', 'coral', 'sun'], ['week', 'This week', 'sun', 'calendar-range'], ['later', 'Later', 'info', 'calendar-check'], ['done', 'Done', 'sage', 'circle-check']];
const VIEWS = [{ value: 'folders', label: 'Folders', icon: 'folder-open' }, { value: 'calendar', label: 'Calendar', icon: 'calendar-days' }];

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

function Numbers({ g }) {
  const open = g.overdue.length + g.today.length + g.week.length + g.later.length;
  const one = (label, n, unit, c) => (
    <View style={{ flex: 1, minWidth: 0 }} accessible accessibilityLabel={`${label}: ${n} ${unit}`}>
      <Txt v="micro" c="muted" style={{ fontFamily: FONT.display, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Txt>
      <Row style={{ flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}><Txt v="stat" c={c} style={{ fontSize: 30, lineHeight: 37 }}>{n}</Txt><Txt v="caption" style={{ fontFamily: FONT.bold }}>{unit}</Txt></Row>
    </View>
  );
  return (
    <Card style={{ gap: 14 }}>
      <Row style={{ gap: 12 }}>{one('Upcoming', open, 'not done', 'brandInk')}{one('This week', g.today.length + g.week.length, 'next 7 days', 'warnInk')}</Row>
      <Row style={{ gap: 12 }}>{one('Overdue', g.overdue.length, 'past due', 'focusInk')}{one('Done', g.done.length, 'completed', 'successInk')}</Row>
    </Card>
  );
}

// The website's Exams & Deadlines page. onOpen(key) opens one item's sheet.
export default function Deadlines({ exams, now, open, onOpen, onClose }) {
  const [view, setView] = useState('folders');
  const tick = useTickExam();
  const [ask, question] = useRemove();
  const all = exams || [];
  if (!all.length) return <Card><EmptyState pose="calendar" title="Nothing scheduled" text="Add an exam, quiz or deadline to get started" /></Card>;
  const g = groupExams(all, now);
  const item = (x) => <ExamItem key={x.id} x={x} now={now} onTick={tick} onOpen={(e) => onOpen(`e${e.id}`)} onDelete={(e) => ask({ title: `Delete ${e.title}?`, text: 'Its reminders go with it. This cannot be undone.', path: `/exams/${e.id}` })} />;
  return (
    <>
      <Numbers g={g} />
      <ComingUp exams={all} now={now} />
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingHorizontal: 4 }}>
        <Txt v="card" accessibilityRole="header">By when</Txt>
        <ViewSwitch label="How to show them" value={view} options={VIEWS} onChange={setView} />
      </Row>
      {view === 'calendar' ? <Month items={all} now={now} renderItem={item} /> : SECTIONS.map(([key, label, tone, icon]) => (g[key].length ? (
        <Folder key={key} tone={tone} plain icon={icon} label={`${label} · ${g[key].length}`} style={{ gap: 10, paddingHorizontal: 10 }}>{g[key].map(item)}</Folder>
      ) : null))}
      <DeadlineSheet item={all.find((x) => `e${x.id}` === open)} now={now} onClose={onClose} />
      {question}
    </>
  );
}

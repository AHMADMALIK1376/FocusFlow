import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { put } from '@/lib/api';
import { useAction } from '@/lib/data';
import { afterChange } from '@/lib/save';
import { columnOf, COLUMNS, dueText, isLate } from '@/lib/study';
import { Badge, Card, Dot, EmptyState, Pill, Row } from '@/ui/bits';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Ring from '@/ui/Ring';
import Swipe from '@/ui/Swipe';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';
import Empty from './Empty';

const label = (id) => COLUMNS.find((c) => c.id === id).label;
const nextColumn = (id) => COLUMNS[COLUMNS.findIndex((c) => c.id === id) + 1]?.id;
const byDue = (a, b) => String(a.dueDate || '9').localeCompare(String(b.dueDate || '9')) || (a.order || 0) - (b.order || 0);

export default function Assignments({ assignments, now }) {
  const toast = useToast();
  const [col, setCol] = useState('col-todo');
  const move = useAction(async (a, to) => {
    const from = columnOf(a);
    const send = (columnId) => put(`/assignments/${a.id}/move`, { columnId, order: a.order || 0 });
    await send(to);
    afterChange();
    toast(`Moved to ${label(to)}`, { action: 'Undo', onAction: () => send(from).then(afterChange).catch((e) => toast(e.message, { tone: 'focus' })) });
  });
  const all = assignments || [];
  if (!all.length) return <Empty pose="paper" title="No assignments yet" text="Add one, or scan your assignments list" scan="Scan" kind="assignments" add="Add assignment" href="/assignment" />;

  const inCol = (id) => all.filter((a) => columnOf(a) === id);
  const done = inCol('col-done').length;
  const late = all.filter((a) => isLate(a, now)).length;
  const list = inCol(col).sort(col === 'col-done' ? (a, b) => byDue(b, a) : byDue);
  const to = nextColumn(col);
  return (
    <>
      <Card>
        <Row style={{ gap: 16 }}>
          <Ring size={64} stroke={8} value={(done / all.length) * 100} label={`${done} of ${all.length} submitted`}><Txt v="stat" style={{ fontSize: 13, lineHeight: 16 }} maxFontSizeMultiplier={1}>{`${done}/${all.length}`}</Txt></Ring>
          <View style={{ flex: 1, gap: 6 }}>
            <Txt v="card">{`${done} of ${all.length} submitted`}</Txt>
            {late ? <Badge tone="focus" icon="triangle-alert">{`${late} overdue`}</Badge> : <Badge tone="success" icon="circle-check">Nothing overdue</Badge>}
          </View>
        </Row>
      </Card>
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>
        {COLUMNS.map((c) => <Pill key={c.id} active={c.id === col} onPress={() => setCol(c.id)}>{`${c.label} ${inCol(c.id).length}`}</Pill>)}
      </Row>
      {move.error ? <Txt v="label" c="focusInk">{move.error}</Txt> : null}
      <View style={{ gap: 12 }}>
        {list.map((a) => (
          <Swipe key={a.id} label={to ? label(to) : ''} disabled={!to || move.busy} onSwipe={() => move.run(a, to)}>
            <Card tone={isLate(a, now) ? 'blush' : 'plain'} onPress={() => router.push(`/assignment?id=${a.id}`)} label={`${a.title}, ${dueText(a, now)}`} style={{ gap: 8, paddingRight: to ? 72 : 16 }}>
              {a.subjectName ? <Row style={{ gap: 6 }}><Dot color={a.subjectColor} /><Txt v="bodySm" numberOfLines={1} style={{ flex: 1 }}>{a.subjectName}</Txt></Row> : null}
              <Row style={{ gap: 8 }}><Txt v="card" style={{ fontSize: 17, flexShrink: 1 }}>{a.title}</Txt>{a.files?.length ? <Icon name="paperclip" size={18} c="muted" /> : null}</Row>
              <Row style={{ gap: 8, flexWrap: 'wrap' }}>{isLate(a, now) ? <Badge tone="focus" icon="triangle-alert">Overdue</Badge> : null}{a.dueDate ? <Txt v="caption">{dueText(a, now)}</Txt> : null}</Row>
            </Card>
            {to ? (
              <Press label={`Move ${a.title} to ${label(to)}`} disabled={move.busy} onPress={() => move.run(a, to)} style={{ position: 'absolute', right: 8, top: 0, bottom: 0, width: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                <Icon name={to === 'col-done' ? 'circle-check' : 'chevron-right'} size={24} c="brandInk" /><Txt v="micro" c="brandInk" style={{ fontFamily: 'Nunito_700Bold' }}>{label(to)}</Txt>
              </Press>
            ) : null}
          </Swipe>
        ))}
        {!list.length ? <EmptyState compact pose={col === 'col-done' ? 'paper' : 'happy'} title={{ 'col-todo': 'Nothing left to start', 'col-doing': 'Nothing in progress', 'col-done': 'Nothing submitted yet' }[col]} text={{ 'col-todo': 'Tap plus to add an assignment', 'col-doing': 'Move one here when you start it', 'col-done': 'Finished work shows here' }[col]} /> : null}
      </View>
    </>
  );
}

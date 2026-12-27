import React, { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { post } from '@/lib/api';
import { useAction } from '@/lib/data';
import { ymd } from '@/lib/dates';
import { dayOffText, holidaysText, kindOf, moveText, slotOptions } from '@/lib/daysOff';
import { afterChange } from '@/lib/save';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge, Lines, Row } from '@/ui/bits';
import Button, { RoundButton } from '@/ui/Button';
import Folder from '@/ui/Folder';
import Icon from '@/ui/Icon';
import Txt from '@/ui/Txt';
import useRemove from '@/ui/useRemove';
import { DayOffWindow, MoveWindow } from './DayWindows';

const FIRST = 4; // rows shown before "Show all"

function Item({ mark, title, sub, tone, badge, action, onRemove }) {
  const narrow = useWindowDimensions().width < 345; // then the badge goes under the name
  const tag = <Badge tone={tone} style={{ paddingHorizontal: 9, alignSelf: narrow ? 'flex-start' : 'center', marginTop: narrow ? 3 : 0 }}>{badge}</Badge>;
  return (
    <Row style={{ gap: 9, paddingVertical: 9 }}>
      <View style={{ width: 16, alignItems: 'center' }}>{mark}</View>
      <View style={{ flex: 1, minWidth: 0 }}><Txt v="label" style={{ fontSize: 14.5 }}>{title}</Txt><Txt v="caption" c="muted">{sub}</Txt>{narrow ? tag : null}</View>
      {narrow ? null : tag}
      <RoundButton icon="trash-2" size={36} fill="surface2" c="muted" label={action} onPress={onRemove} />
    </Row>
  );
}

function Rows({ list, children }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <Lines>{(all ? list : list.slice(0, FIRST)).map(children)}</Lines>
      {list.length > FIRST ? <Button kind="quiet" size="sm" style={{ marginTop: 6 }} onPress={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${list.length}`}</Button> : null}
    </>
  );
}
const Count = ({ c, children }) => <Txt v="label" c={c} style={{ flexGrow: 1, flexShrink: 1, fontFamily: FONT.bold }}>{children}</Txt>;

// The website's "Days off" folder: holidays, paper dates and swapped days. The attendance skyline and the reminders follow them.
export function DaysOffPanel({ overrides, now }) {
  const t = useTheme();
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState('');
  const [ask, question] = useRemove();
  const list = overrides || [];
  const holidays = useAction(async () => { setNote(holidaysText(await post('/calendar-overrides/import-holidays', { year: now.getFullYear() }))); afterChange(); });
  return (
    <Folder tone="sun" plain icon="calendar-off" label="Days off">
      <Row style={{ gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
        <Count c="warnInk">{`${list.length} marked`}</Count>
        <Button kind="soft" size="sm" tight icon="download" busy={holidays.busy} onPress={() => holidays.run()}>Public holidays</Button>
        <RoundButton icon="plus" fill="sageBtn" c="onSage" label="Add days off" onPress={() => setAdding(true)} />
      </Row>
      {note || holidays.error ? <Txt v="caption" c={holidays.error ? 'focusInk' : 'successInk'} accessibilityLiveRegion="polite" style={{ marginBottom: 4 }}>{holidays.error || note}</Txt> : null}
      {list.length ? (
        <Rows list={list}>
          {(o) => {
            const k = kindOf(o.kind);
            const name = o.label || k.label;
            return <Item key={o.id} mark={<View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.c.muted }} />} title={name} sub={dayOffText(o)} tone={k.tone} badge={k.label} action={`Remove ${name}`} onRemove={() => ask({ path: `/calendar-overrides/${o.id}`, title: `Remove ${name}?`, text: 'Classes and reminders go back to normal on those days.' })} />;
          }}
        </Rows>
      ) : <Txt v="caption" c="muted">{"Add a holiday, your paper dates, or a weekend that runs another day's classes. Your reminders follow it."}</Txt>}
      {adding ? <DayOffWindow today={ymd(now)} onClose={() => setAdding(false)} /> : null}
      {question}
    </Folder>
  );
}

export function MovedPanel({ moves, subjects, now }) {
  const [adding, setAdding] = useState(false);
  const [clashes, setClashes] = useState([]);
  const [ask, question] = useRemove();
  const list = moves || [];
  const slots = slotOptions(subjects);
  return (
    <Folder tone="info" plain icon="calendar-sync" label="Moved classes">
      <Row style={{ gap: 8, marginBottom: 4 }}>
        <Count c="infoInk">{`${list.length} moved`}</Count>
        {slots.length ? <RoundButton icon="plus" fill="sageBtn" c="onSage" label="Move a class" onPress={() => setAdding(true)} /> : null}
      </Row>
      {clashes.length ? (
        <View style={{ marginBottom: 4 }}>
          <Txt v="caption" c="warnInk" style={{ fontFamily: FONT.bold }}>Saved, but two classes are now at the same time:</Txt>
          {clashes.map((c, i) => <Txt key={i} v="caption" c="warnInk">{`${c.a} (${fmt12(c.aAt)}) and ${c.b} (${fmt12(c.bAt)})`}</Txt>)}
        </View>
      ) : null}
      {list.length ? (
        <Rows list={list}>
          {(m) => (
            <Item key={m.id} mark={<Icon name="calendar-sync" size={15} c="brandInk" />} title={m.subjectName || 'Class'} sub={[moveText(m), m.note].filter(Boolean).join(' · ')} tone={m.toDate ? 'warn' : 'muted'} badge={m.toDate ? 'Moved' : 'Called off'}
              action={`Put ${m.subjectName || 'this class'} back`} onRemove={() => ask({ path: `/class-moves/${m.id}`, title: 'Put this class back?', text: `${m.subjectName || 'The class'} goes back to its normal time.` })} />
          )}
        </Rows>
      ) : <Txt v="caption" c="muted">{slots.length ? 'When a teacher takes a class on another day, add it here and your reminders follow it.' : 'Add class times to a subject first.'}</Txt>}
      {adding ? <MoveWindow today={ymd(now)} slots={slots} onClose={() => setAdding(false)} onClash={setClashes} /> : null}
      {question}
    </Folder>
  );
}

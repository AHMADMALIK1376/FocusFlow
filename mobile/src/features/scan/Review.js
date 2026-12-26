import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useAction } from '@/lib/data';
import { afterChange } from '@/lib/save';
import { Badge, Card, Dot, Lines, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import Decor from '@/ui/Decor';
import { Select } from '@/ui/Field';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen, { BackHeader } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';
import EditRow from './EditRow';
import { compare, countLine, saveAll, savedLine } from './scan';

const TAG = { new: ['brand', 'New'], changed: ['info', 'Changed'], same: ['muted', 'Same'] };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function ScannedRow({ kind, row, ctx, onPress }) {
  const [tone, tag] = TAG[row.status];
  const name = kind.name(row.data);
  const check = !row.valid ? kind.rules.invalidHint(row.data) : row.status !== 'same' && kind.check(row.data) ? 'Please check' : '';
  return (
    <Press onPress={onPress} label={`${name}, ${tag}. Edit`} scale={0.985}>
      <Row style={{ gap: 12, paddingVertical: 12, paddingHorizontal: 4 }}>
        <Dot color={kind.color(row.existing || row.data, ctx)} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Txt v="label" style={{ fontSize: 15 }}>{name}</Txt>
          <Txt v="caption" c="muted">{kind.line(row.data, ctx)}</Txt>
          {row.changes.map((c) => <Txt key={c.key} v="caption">{`${c.label}: ${c.to}, was ${c.from || 'empty'}`}</Txt>)}
          {check ? <Row style={{ gap: 4 }}><Icon name="triangle-alert" size={13} /><Txt v="caption" style={{ fontFamily: 'Poppins_700Bold' }}>{check}</Txt></Row> : null}
        </View>
        <Badge tone={tone} style={{ alignSelf: 'center' }}>{tag}</Badge>
        <Icon name="chevron-right" size={18} />
      </Row>
    </Press>
  );
}

// "Check what we found": each row next to what is already saved. Nothing changes until Save is pressed.
export default function Review({ kind, found, ctx, opts, onBack, onSaved }) {
  const toast = useToast();
  const [rows, setRows] = useState(found.rows);
  const [replace, setReplace] = useState(null); // null: not answered, so both are kept
  const [editing, setEditing] = useState(null);
  const [showUnread, setShowUnread] = useState(false);
  const result = useMemo(() => compare(kind, rows, ctx, opts), [kind, rows, ctx, opts]);
  // A row that was removed is still compared, so what it matches is never taken for something old.
  const shown = result.rows.filter((r) => !r.data.removed);
  const ready = shown.filter((r) => r.valid && r.status !== 'same').length;
  const old = replace ? result.old : [];
  const noSubject = kind.rules.noun[0] === 'mark' ? rows.filter((r) => !r.removed && !r.subjectId).length : 0;

  const save = useAction(async () => {
    const done = await saveAll(kind, { rows: shown, old }, ctx, opts);
    await afterChange();
    const line = savedLine(kind, done);
    if (done.failed.length) throw new Error(`Could not save ${done.failed.join(', ')}. ${done.reason} ${line ? 'The rest was saved.' : 'Nothing was changed.'}`);
    toast(line ? `${line[0].toUpperCase()}${line.slice(1)}` : 'Nothing new to save');
    onSaved();
  });

  return (
    <>
      <Screen onRefresh={null} decor={<Decor tone="coral" pose="happy" />}
        head={<View style={{ marginTop: 134 }}><BackHeader title="Check what we found" onBack={onBack} /></View>}
        dock={(
          <>
            {save.error ? <Txt v="label" c="focusInk" accessibilityLiveRegion="polite">{save.error}</Txt> : null}
            {ready || old.length ? <Button onPress={() => save.run()} busy={save.busy}>{ready ? `Save ${plural(ready, 'item')}${old.length ? ` and delete ${old.length}` : ''}` : kind.rules.removeButton(old.length)}</Button>
              : shown.some((r) => r.status !== 'same') ? <Button disabled>Fill in what is missing</Button>
                : <Button onPress={onSaved}>Everything is saved already</Button>}
          </>
        )}>
        <Txt style={{ paddingHorizontal: 4, fontFamily: 'Poppins_600SemiBold' }}>{countLine(shown, result.mostlyDifferent)}</Txt>

        {(replace || result.mostlyDifferent) && result.old.length ? (
          <Card pad={20}>
            <View style={{ gap: 12 }}>
              <Badge tone="warn" icon="triangle-alert">Check this</Badge>
              <Txt v="card" style={{ fontSize: 18, lineHeight: 24 }}>{replace ? kind.rules.removeHeading(old.length) : 'This looks very different from what you have saved. Replace your old data?'}</Txt>
              <Txt v="bodySm">{replace ? old.map((e) => kind.rules.label(e, ctx)).join(', ') : kind.rules.replaceExplain}</Txt>
              <Row style={{ gap: 12 }}>
                {replace ? <Button kind="neu" size="md" style={{ flex: 1 }} onPress={() => setReplace(false)}>Keep them instead</Button> : (
                  <>
                    <Button kind="soft" size="md" tight style={{ flex: 1 }} onPress={() => setReplace(true)}>Replace</Button>
                    {replace === null ? <Button kind="neu" size="md" tight style={{ flex: 1 }} onPress={() => setReplace(false)}>Keep both</Button> : <Row style={{ flex: 1, gap: 6, justifyContent: 'center' }}><Icon name="check" size={18} /><Txt v="label">Keeping both</Txt></Row>}
                  </>
                )}
              </Row>
            </View>
          </Card>
        ) : null}

        {noSubject ? (
          <Card>
            <Select label={`Subject for the ${plural(noSubject, 'mark')} without one`} value="" placeholder="Pick a subject" options={(ctx.subjects || []).map((s) => ({ value: s.id, label: s.name }))}
              onChange={(subjectId) => { setReplace(null); setRows((list) => list.map((r) => (r.subjectId ? r : { ...r, subjectId }))); }} />
          </Card>
        ) : null}

        {shown.length ? (
          <Card>
            <Lines>{result.rows.map((r, i) => (r.data.removed ? null : <ScannedRow key={i} kind={kind} row={r} ctx={ctx} onPress={() => setEditing(i)} />)).filter(Boolean)}</Lines>
          </Card>
        ) : <Txt center c="muted">Every row was removed.</Txt>}

        {found.unread.length ? (
          <Card onPress={() => setShowUnread((v) => !v)} label={`${plural(found.unread.length, 'line')} we could not use`}>
            <Row style={{ justifyContent: 'space-between', gap: 12, paddingHorizontal: 4 }}>
              <Txt v="label">{`${plural(found.unread.length, 'line')} we could not use`}</Txt>
              <Icon name="chevron-down" size={18} />
            </Row>
            {showUnread ? <View style={{ gap: 4, marginTop: 12, paddingHorizontal: 4 }}>{found.unread.map((l, i) => <Txt key={i} v="caption" c="muted">{l}</Txt>)}</View> : null}
          </Card>
        ) : null}
      </Screen>
      {editing !== null && result.rows[editing] ? (
        <EditRow kind={kind} row={result.rows[editing]} subjects={ctx.subjects || []} onClose={() => setEditing(null)}
          onDone={(data) => { setRows((list) => list.map((r, i) => (i === editing ? data : r))); setEditing(null); }}
          onRemove={() => { setRows((list) => list.map((r, i) => (i === editing ? { ...r, removed: true } : r))); setEditing(null); }} />
      ) : null}
    </>
  );
}

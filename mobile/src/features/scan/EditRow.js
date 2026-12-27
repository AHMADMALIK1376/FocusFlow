import React, { useState } from 'react';
import { View } from 'react-native';
import ClassTimes from '@/features/ClassTimes';
import { toNumber } from '@/lib/forms';
import { Badge, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import { DateField, Field, Select, TimeField } from '@/ui/Field';
import { Sheet } from '@/ui/Sheet';
import Txt from '@/ui/Txt';

function One({ f, value, set, subjects }) {
  if (f.kind === 'subject') return <Select label={f.label} value={value || ''} options={[{ value: '', label: 'No subject' }, ...subjects.map((s) => ({ value: s.id, label: s.name }))]} onChange={set} />;
  if (f.kind === 'pick') return <Select label={f.label} value={value} options={f.options.includes(value) || !value ? f.options : [value, ...f.options]} onChange={set} />;
  if (f.kind === 'date') return <DateField label={f.label} value={value} onChange={set} clearable />;
  if (f.kind === 'time') return <TimeField label={f.label} value={value} onChange={set} clearable />;
  return <Field label={f.label} value={String(value ?? '')} onChangeText={set} keyboardType={f.kind === 'number' ? 'decimal-pad' : undefined} multiline={f.kind === 'long'} maxLength={f.kind === 'long' ? 500 : 120} />;
}

// One scanned row, to correct before saving. Nothing here is saved to the account yet.
export default function EditRow({ kind, row, subjects, onClose, onDone, onRemove }) {
  const [data, setData] = useState(row.data);
  const done = () => {
    const out = { ...data };
    for (const f of kind.fields) if (f.kind === 'number') out[f.key] = toNumber(data[f.key]) ?? '';
    onDone(out);
  };
  return (
    <Sheet open onClose={onClose} title="Edit this row">
      <View style={{ gap: 16 }}>
        {kind.fields.map((f) => {
          const was = row.changes.find((c) => c.key === f.key);
          return (
            <View key={f.key} style={{ gap: 8 }}>
              {f.kind === 'slots' ? (
                <>
                  <Txt v="label">Class times</Txt>
                  <ClassTimes schedule={data.schedule || []} onChange={(fn) => setData((d) => ({ ...d, schedule: fn(d.schedule || []) }))} />
                </>
              ) : <One f={f} value={data[f.key]} subjects={subjects} set={(v) => setData((d) => ({ ...d, [f.key]: v }))} />}
              {was ? <Row style={{ gap: 6 }}><Badge tone="info">Changed</Badge><Txt v="caption" style={{ flex: 1 }}>{`Was: ${was.from || 'empty'}`}</Txt></Row> : null}
            </View>
          );
        })}
        <Button onPress={done}>Done</Button>
        <Button kind="ghost" size="md" onPress={onRemove}>Remove this row</Button>
      </View>
    </Sheet>
  );
}

import React from 'react';
import { View } from 'react-native';
import { alpha } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { DAYS } from '@/lib/dates';
import { slotProblem } from '@/lib/forms';
import { Row } from '@/ui/bits';
import Button, { RoundButton } from '@/ui/Button';
import { Field, Select, TimeField } from '@/ui/Field';
import { Grid2 } from '@/ui/Screen';

// The weekly class times of a subject: day, start, end and room, as many as needed.
// onChange gets a function from the old list to the new one. tried: also show what is missing.
export default function ClassTimes({ schedule, onChange, tried }) {
  const t = useTheme();
  const set = (i, patch) => onChange((list) => list.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const last = schedule[schedule.length - 1];
  const next = { day: last ? DAYS[(DAYS.indexOf(last.day) + 1) % 5] : 'Monday', start: last?.start || '', end: last?.end || '', room: last?.room || '' };
  return (
    <View style={{ gap: 12 }}>
      {schedule.map((x, i) => (
        <View key={i} style={{ gap: 8, padding: 10, borderRadius: 18, borderWidth: 1.5, borderColor: alpha(t.c.ink, 0.1) }}>
          <Row style={{ gap: 12, alignItems: 'flex-end' }}>
            <Select label="Day" value={x.day} options={DAYS} onChange={(day) => set(i, { day })} style={{ flex: 1 }} />
            <RoundButton icon="trash-2" size={44} label={`Remove ${x.day} class`} onPress={() => onChange((list) => list.filter((_, k) => k !== i))} />
          </Row>
          <Grid2>
            <TimeField label="Start" placeholder="11:00 AM" value={x.start} onChange={(start) => set(i, { start })} error={tried ? slotProblem(x) : ''} />
            <TimeField label="End" placeholder="12:30 PM" value={x.end} onChange={(end) => set(i, { end })} />
          </Grid2>
          <Field label="Room" placeholder="Room 204" value={x.room || ''} onChangeText={(room) => set(i, { room })} maxLength={60} />
        </View>
      ))}
      <Button kind="neu" size="md" icon="plus" onPress={() => onChange((list) => [...list, next])}>Add class time</Button>
    </View>
  );
}

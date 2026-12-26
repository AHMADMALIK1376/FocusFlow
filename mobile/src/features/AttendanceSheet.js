import React from 'react';
import { View } from 'react-native';
import { api, del, post } from '@/lib/api';
import { refresh, useAction } from '@/lib/data';
import { fullDay, timeSpan } from '@/lib/dates';
import { syncReminders } from '@/lib/notifications';
import { roomText } from '@/lib/study';
import Button from '@/ui/Button';
import { Grid2 } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

// Saves one answer. One tap, no Save button; the toast can take it back.
export function useMark() {
  const toast = useToast();
  return useAction(async ({ subjectId, date, status, before }) => {
    const send = (s) => post(`/subject-attendance/subjects/${subjectId}`, { date, status: s });
    await send(status);
    refresh();
    syncReminders();
    toast('Attendance saved', {
      action: 'Undo',
      onAction: async () => {
        try {
          if (before) await send(before);
          else {
            const { records } = await api(`/subject-attendance/subjects/${subjectId}`);
            const saved = records.find((r) => r.date === date);
            if (saved) await del(`/subject-attendance/records/${saved.id}`);
          }
          await refresh();
        } catch (e) { toast(e.message, { tone: 'focus' }); }
      },
    });
  });
}

// X2. `target`: { subjectId, name, date, start?, end?, room?, status? } or null when closed.
export default function AttendanceSheet({ target, onClose }) {
  const { run, busy, error } = useMark();
  const mark = (status) => async () => { if (await run({ ...target, status, before: target.status }) !== false) onClose(); };
  const line = target ? [target.start ? timeSpan(target.start, target.end) : fullDay(target.date), roomText(target.room)].filter(Boolean).join(' · ') : '';
  return (
    <Sheet open={target} onClose={onClose} title={target?.name}>
      <View style={{ gap: 16 }}>
        <Txt v="bodySm" c="muted">{line}</Txt>
        <Button icon="check" onPress={mark('Present')} busy={busy}>Attended</Button>
        <Grid2>
          <Button kind="neu" size="md" tight icon="clock" onPress={mark('Late')} disabled={busy}>Late</Button>
          <Button kind="neu" size="md" tight icon="x" onPress={mark('Absent')} disabled={busy}>Missed</Button>
        </Grid2>
        <Grid2>
          <Button kind="neu" size="md" tight icon="file-text" onPress={mark('Excused')} disabled={busy}>Excused</Button>
          <Button kind="neu" size="md" tight icon="hourglass" onPress={onClose} disabled={busy}>Not sure yet</Button>
        </Grid2>
        {error ? <Txt v="bodySm" c="focusInk">{error}</Txt> : null}
      </View>
    </Sheet>
  );
}

import React from 'react';
import { DaysOffPanel, MovedPanel } from '@/features/attendance/DayPanels';
import { useAll, useNow } from '@/lib/data';
import { CALENDAR } from '@/lib/study';
import PageHead from '@/ui/PageHead';
import Screen from '@/ui/Screen';

export default function DaysOff() {
  const now = useNow();
  const d = useAll({ overrides: CALENDAR.overrides, moves: CALENDAR.moves, subjects: '/subjects' });
  return (
    <Screen logo tab="progress" data={d} head={<PageHead title="Days off" sub="Holidays, paper dates and classes that moved. Your reminders follow them." pose="calendar" />}>
      <DaysOffPanel overrides={d.overrides} now={now} />
      <MovedPanel moves={d.moves} subjects={d.subjects} now={now} />
    </Screen>
  );
}

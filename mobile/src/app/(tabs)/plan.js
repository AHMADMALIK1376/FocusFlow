import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import Assignments from '@/features/plan/Assignments';
import Deadlines from '@/features/plan/Deadlines';
import Week from '@/features/plan/Week';
import { useAll, useNow } from '@/lib/data';
import { Segments } from '@/ui/bits';
import PageHead from '@/ui/PageHead';
import Screen from '@/ui/Screen';

const VIEWS = [{ value: 'deadlines', label: 'Deadlines' }, { value: 'assignments', label: 'Assignments' }, { value: 'week', label: 'Week' }];

const go = (href) => () => router.push(href);
const HEADS = {
  deadlines: { title: 'Exams & Deadlines', small: true, sub: "Everything with a due date, sorted by what's next.", pose: 'deadline', action: { label: 'Add', name: 'Add an exam or deadline', onPress: go('/deadline') }, more: [{ icon: 'scan-line', label: 'Scan date sheet', onPress: go('/scan?kind=exams') }] },
  assignments: { title: 'Assignments', sub: 'What to hand in, and how far you are.', pose: 'paper', action: { label: 'Add', name: 'Add an assignment', onPress: go('/assignment') }, more: [{ icon: 'scan-line', label: 'Scan assignments', onPress: go('/scan?kind=assignments') }] },
  week: { title: 'Your week', sub: 'Your classes, day by day.', pose: 'timetable', action: { label: 'Add class', onPress: go('/subject/edit') }, more: [{ icon: 'scan-line', label: 'Scan timetable', onPress: go('/scan?kind=timetable') }] },
};

export default function Plan() {
  const params = useLocalSearchParams();
  const now = useNow();
  const scroll = useRef(null);
  useScrollToTop(scroll);
  const [view, setView] = useState('deadlines');
  const [open, setOpen] = useState(null);
  // Links from other screens: /plan?view=week, /plan?open=e12
  useEffect(() => {
    if (params.view) setView(params.view);
    if (params.open) { setView('deadlines'); setOpen(params.open); }
    if (params.view || params.open) router.setParams({ view: undefined, open: undefined });
  }, [params.view, params.open]);
  const close = useCallback(() => setOpen(null), []);
  const d = useAll({ exams: '/exams', assignments: '/assignments', subjects: '/subjects' });
  const Body = { deadlines: Deadlines, assignments: Assignments, week: Week }[view];
  return (
    <>
      <Screen logo ref={scroll} tabs data={d} loadingTiles={0} head={(
        <View style={{ gap: 16 }}>
          <Segments label="Plan views" value={view} options={VIEWS} onChange={setView} />
          <PageHead {...HEADS[view]} />
        </View>
      )}>
        {() => <Body {...d} now={now} open={open} onOpen={setOpen} onClose={close} />}
      </Screen>
    </>
  );
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import Assignments from '@/features/plan/Assignments';
import Deadlines from '@/features/plan/Deadlines';
import Week from '@/features/plan/Week';
import { useAll, useNow } from '@/lib/data';
import { Segments } from '@/ui/bits';
import Fab from '@/ui/Fab';
import Screen, { ScreenTitle } from '@/ui/Screen';
import TopBar from '@/ui/TopBar';

const VIEWS = [{ value: 'deadlines', label: 'Deadlines' }, { value: 'assignments', label: 'Assignments' }, { value: 'week', label: 'Week' }];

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
      <Screen ref={scroll} tabs data={d} loadingTiles={0} head={(
        <View style={{ gap: 16 }}>
          <TopBar />
          <ScreenTitle title="Plan" />
          <Segments label="Plan views" value={view} options={VIEWS} onChange={setView} />
        </View>
      )}>
        {() => <Body {...d} now={now} open={open} onOpen={setOpen} onClose={close} />}
      </Screen>
      <Fab />
    </>
  );
}

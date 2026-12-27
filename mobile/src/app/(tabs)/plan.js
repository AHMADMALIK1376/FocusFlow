import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import Assignments from '@/features/plan/Assignments';
import Deadlines from '@/features/plan/Deadlines';
import Week from '@/features/plan/Week';
import { useAll, useNow } from '@/lib/data';
import { Segments } from '@/ui/bits';
import Button from '@/ui/Button';
import Fab from '@/ui/Fab';
import PageHead from '@/ui/PageHead';
import Screen from '@/ui/Screen';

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
      <Screen logo ref={scroll} tabs data={d} loadingTiles={0} head={(
        <View style={{ gap: 16 }}>
          <Segments label="Plan views" value={view} options={VIEWS} onChange={setView} />
          {view === 'deadlines' ? (
            <PageHead title="Exams & Deadlines" sub="Everything with a due date, sorted by what's next." pose="deadline">
              <Button size="sm" icon="scan-line" onPress={() => router.push('/scan?kind=exams')}>SCAN DATE SHEET</Button>
              <Button size="sm" icon="plus" onPress={() => router.push('/deadline')}>ADD</Button>
            </PageHead>
          ) : <PageHead title={view === 'week' ? 'Your week' : 'Assignments'} sub={view === 'week' ? 'Your classes, day by day.' : 'What to hand in, and how far you are.'} pose={view === 'week' ? 'timetable' : 'paper'} />}
        </View>
      )}>
        {() => <Body {...d} now={now} open={open} onOpen={setOpen} onClose={close} />}
      </Screen>
      <Fab />
    </>
  );
}

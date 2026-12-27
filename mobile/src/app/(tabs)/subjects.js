import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useScrollToTop } from 'expo-router';
import SubjectTable from '@/features/subjects/SubjectTable';
import WeekFolders from '@/features/subjects/WeekFolders';
import { useAll, useNow } from '@/lib/data';
import { usePrefs } from '@/lib/prefs';
import { isCurrent } from '@/lib/study';
import { Card, EmptyState, ListRow, ViewSwitch } from '@/ui/bits';
import Button from '@/ui/Button';
import Fab from '@/ui/Fab';
import Icon from '@/ui/Icon';
import PageHead from '@/ui/PageHead';
import Screen from '@/ui/Screen';

const VIEWS = [{ value: 'timetable', label: 'Timetable', icon: 'calendar-days' }, { value: 'table', label: 'Table', icon: 'layout-grid' }];

export default function Subjects() {
  const now = useNow();
  const scroll = useRef(null);
  useScrollToTop(scroll);
  const [showOld, setShowOld] = useState(false);
  const { prefs, update } = usePrefs();
  const [picked, setPicked] = useState(null);
  const d = useAll({ subjects: '/subjects', overview: '/subject-attendance/overview' });
  const current = (d.subjects || []).filter(isCurrent);
  const old = (d.subjects || []).filter((s) => !isCurrent(s));
  const term = current.find((s) => s.term)?.term;
  const view = picked || (prefs.subjectsView === 'table' ? 'table' : 'timetable');
  const rowOf = (s) => d.overview?.subjects?.find((r) => r.id === s.id);
  // Remembered with the account. If that does not get through, the page still shows what was picked.
  const show = (subjectsView) => { setPicked(subjectsView); update((p) => ({ ...p, subjectsView })).catch(() => {}); };

  return (
    <>
      <Screen logo ref={scroll} tabs data={d} head={(
        <PageHead title="Subjects" sub={`Your courses this term${term ? ` (${term})` : ''}: schedule, grades, attendance and more in one place.`} pose="book"
          aside={current.length ? <ViewSwitch label="How to show the subjects" value={view} options={VIEWS} onChange={show} /> : null}>
          {current.length ? (
            <>
              <Button kind="soft" size="sm" icon="orbit" onPress={() => router.push('/subject/progress')}>Progress graph</Button>
              <Button size="sm" icon="scan-line" onPress={() => router.push('/scan')}>IMPORT TIMETABLE</Button>
              <Button size="sm" icon="plus" onPress={() => router.push('/subject/edit')}>ADD SUBJECT</Button>
            </>
          ) : null}
        </PageHead>
      )}>
        {!current.length ? (
          <View style={{ flex: 1, justifyContent: 'flex-end', gap: 4, paddingBottom: 24 }}>
            <EmptyState pose="book" title="No subjects yet" text="Import your timetable from a screenshot, or add courses one by one" />
            <View style={{ gap: 12 }}>
              <Button icon="scan-line" onPress={() => router.push('/scan')}>Scan timetable</Button>
              <Button kind="neu" icon="plus" onPress={() => router.push('/subject/edit')}>Add subject</Button>
            </View>
          </View>
        ) : view === 'table' ? <SubjectTable subjects={current} rowOf={rowOf} /> : <WeekFolders subjects={current} now={now} />}
        {old.length ? (
          <Card pad={4}>
            <ListRow icon="archive" title={`Archived, ${old.length} subject${old.length === 1 ? '' : 's'}`} right={<Icon name={showOld ? 'chevron-down' : 'chevron-right'} size={18} c="muted" />} onPress={() => setShowOld((v) => !v)} />
            {showOld ? old.map((s) => <ListRow key={s.id} title={s.name} sub={s.code} chevron style={{ paddingLeft: 64 }} onPress={() => router.push(`/subject/${s.id}`)} />) : null}
          </Card>
        ) : null}
      </Screen>
      {current.length ? <Fab /> : null}
    </>
  );
}

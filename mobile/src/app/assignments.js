import React from 'react';
import Assignments, { ASSIGNMENTS_HEAD } from '@/features/plan/Assignments';
import { useAll, useNow } from '@/lib/data';
import PageHead from '@/ui/PageHead';
import Screen from '@/ui/Screen';

// Assignments as a page of its own, from the sidebar. The Plan tab has the same list.
export default function AssignmentsPage() {
  const now = useNow();
  const d = useAll({ assignments: '/assignments', subjects: '/subjects' });
  return <Screen logo tab="plan" data={d} head={<PageHead back {...ASSIGNMENTS_HEAD} />}>{() => <Assignments {...d} now={now} />}</Screen>;
}

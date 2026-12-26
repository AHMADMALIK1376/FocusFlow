import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ListRow } from './bits';
import Clay from './Clay';
import Icon from './Icon';
import Press from './Press';
import { Sheet } from './Sheet';

const ROWS = [
  { icon: 'scan-line', title: 'Scan a screenshot', sub: 'Timetable, date sheet, marks, assignments', href: '/scan' },
  { icon: 'graduation-cap', title: 'Add a subject', href: '/subject/edit' },
  { icon: 'calendar-clock', title: 'Add an exam or deadline', href: '/deadline' },
  { icon: 'square-kanban', title: 'Add an assignment', href: '/assignment' },
];

// The round plus button above the tab bar, and the sheet it opens.
export default function Fab() {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  return (
    <>
      <View style={{ position: 'absolute', right: 14, bottom: 68 + insets.bottom }}>
        <Press label="Add" onPress={() => setOpen(true)} scale={0.94}>
          <Clay fill="coral" shadow="clayBrand" radius={26} style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={24} c="onBrand" /></Clay>
        </Press>
      </View>
      <Sheet open={open} onClose={() => setOpen(false)} title="Add">
        <View style={{ gap: 4, marginHorizontal: -12 }}>
          {ROWS.map((r) => <ListRow key={r.href} icon={r.icon} title={r.title} sub={r.sub} chevron onPress={() => { setOpen(false); router.push(r.href); }} />)}
        </View>
      </Sheet>
    </>
  );
}

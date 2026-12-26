import React from 'react';
import { View } from 'react-native';
import { Card, CheckDot, Lines, ListRow } from '@/ui/bits';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

// The languages the web app is already translated into. The phone app is English until its own words are too.
const SOON = [['اردو', 'Urdu'], ['العربية', 'Arabic'], ['हिन्दी', 'Hindi'], ['Español', 'Spanish'], ['Français', 'French'], ['Deutsch', 'German'], ['Português', 'Portuguese'], ['中文', 'Chinese']];

export default function Language() {
  return (
    <Screen onRefresh={null} head={<View style={{ gap: 20 }}><TopBar plain /><BackHeader title="Language" /></View>}>
      <Card><ListRow title="English" sub="English" style={{ paddingHorizontal: 4 }} right={<View pointerEvents="none"><CheckDot on label="English, chosen" /></View>} /></Card>
      <Section title="Not in the app yet" small>
        <Card>
          <Lines>{SOON.map(([own, name]) => <ListRow key={name} title={<Txt v="label" style={{ fontSize: 15, textAlign: 'left', alignSelf: 'flex-start' }}>{own}</Txt>} sub={name} style={{ paddingHorizontal: 4 }} />)}</Lines>
        </Card>
      </Section>
      <Txt v="caption" c="muted" center style={{ paddingHorizontal: 12 }}>FocusFlow on the web already speaks these languages.</Txt>
    </Screen>
  );
}

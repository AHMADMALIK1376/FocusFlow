import React, { useRef } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useSession } from '@/lib/session';
import { mix } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, IconTile, ListRow } from '@/ui/bits';
import Clay from '@/ui/Clay';
import Press from '@/ui/Press';
import Screen, { BackHeader } from '@/ui/Screen';
import Txt from '@/ui/Txt';

const PARTS = [
  ['What we store', 'We keep your name, email and university, plus the classes, deadlines, marks and habits you add. We also keep your settings, such as reminder times and your chosen study buddy. We keep this so the app can show you what is next and remind you at the right time.'],
  ['What we never do', 'We never sell your information. We never show ads. When you scan a screenshot, it is read on your phone and nothing is sent to any AI. We do not read your messages or your photos, only the picture you choose.'],
  ['Your choices', 'You can change your name, university and study buddy any time in Settings. You can turn every reminder off. You can delete your account in Settings, and your data goes with it.'],
  ['Using FocusFlow', 'FocusFlow is a study companion. It helps you keep track of your classes and your work, but it does not replace your university portal. Please check important dates with your university. Be kind to others, and do not misuse the app.'],
  ['Questions', 'If something here is not clear, write to us from Send feedback in Settings.'],
];

export default function Privacy() {
  const t = useTheme();
  const { status, needsSetup } = useSession();
  const scroll = useRef(null);
  const at = useRef({});
  const tiles = [['file-text', t.c.surface], ['lock', t.c.sageLight], ['list-checks', mix(t.c.sunStart, t.c.surface, 0.38)]];
  const dark = t.scheme === 'dark';
  return (
    <Screen ref={scroll} onRefresh={null} head={<BackHeader title="Privacy and Terms" />}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {tiles.map(([icon, fill], i) => (
          <Press key={icon} label={PARTS[i][0]} onPress={() => scroll.current?.scrollTo({ y: at.current[i] || 0, animated: true })} style={{ flex: 1 }}>
            <Clay fill={fill} shadow="neuSm" style={{ minHeight: 112, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
              <IconTile name={icon} fill="surface" c="ink" flat radius={12} />
              <Txt v="caption" center c={dark && i === 1 ? 'onSage' : 'ink'} style={{ fontFamily: 'Nunito_800ExtraBold' }}>{PARTS[i][0]}</Txt>
            </Clay>
          </Press>
        ))}
      </View>
      {PARTS.map(([title, text], i) => (
        <View key={title} style={{ gap: 6, paddingHorizontal: 4 }} onLayout={(e) => { at.current[i] = e.nativeEvent.layout.y - 60; }}>
          <Txt v="card" style={{ fontSize: 18 }} accessibilityRole="header">{title}</Txt>
          <Txt v="bodySm" style={{ lineHeight: 22 }}>{text}</Txt>
        </View>
      ))}
      {status === 'in' && !needsSetup ? <Card pad={4}><ListRow icon="trash-2" iconFill="canvas" title="Delete my account" tone="danger" chevron onPress={() => router.push('/settings/delete')} /></Card> : null}
    </Screen>
  );
}

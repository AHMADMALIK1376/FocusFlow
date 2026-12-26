import React, { useEffect, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { alpha } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import Press from './Press';
import TabIcon from './TabIcon';
import Txt from './Txt';

export const TABS = [
  { id: 'index', href: '/', label: 'Today', icon: 'house' },
  { id: 'subjects', href: '/subjects', label: 'Subjects', icon: 'graduation-cap' },
  { id: 'plan', href: '/plan', label: 'Plan', icon: 'calendar-days' },
  { id: 'progress', href: '/progress', label: 'Progress', icon: 'trending-up' },
];

export default function TabBar({ current, onPress }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  if (typing) return null;
  const go = onPress || ((tab) => router.dismissTo(tab.href));
  return (
    // Full width, fixed to the bottom edge, round at the top corners. Its colour goes on under the phone's own buttons, and the tabs stay above them.
    <View accessibilityRole="tablist" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingBottom: insets.bottom, backgroundColor: t.c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, boxShadow: `0 -4px 14px -4px ${alpha(t.c.shadowColor, 0.45)}` }}>
      <View style={{ flexDirection: 'row', width: '100%', maxWidth: 640 }}>
        {TABS.map((tab) => {
          const on = tab.id === current;
          return (
            <Press key={tab.id} role="tab" label={tab.label} selected={on} onPress={() => go(tab)} style={{ flex: 1, minHeight: 58, paddingTop: 10, paddingBottom: 6, gap: 4, alignItems: 'center' }}>
              {on ? <View style={{ position: 'absolute', top: 0, width: 8, height: 4, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: t.c.brand }} /> : null}
              <TabIcon name={tab.icon} on={on} />
              <Txt v="micro" c={on ? 'brandInk' : 'ink'} style={{ fontFamily: FONT.bold }} numberOfLines={1} maxFontSizeMultiplier={1.1}>{tab.label}</Txt>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

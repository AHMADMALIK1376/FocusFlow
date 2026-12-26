import React, { useEffect, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Clay from './Clay';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

export const TABS = [
  { id: 'index', href: '/', label: 'Today', icon: 'house' },
  { id: 'subjects', href: '/subjects', label: 'Subjects', icon: 'graduation-cap' },
  { id: 'plan', href: '/plan', label: 'Plan', icon: 'calendar-days' },
  { id: 'progress', href: '/progress', label: 'Progress', icon: 'trending-up' },
];

export default function TabBar({ current, onPress }) {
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
    // Fixed to the bottom edge. Its colour goes on under the phone's own buttons, and the tabs stay above them.
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
      <Clay fill="coral" shadow={null} radius={0} style={{ paddingTop: 3, paddingHorizontal: 6, paddingBottom: 3 + insets.bottom, alignItems: 'center' }} accessibilityRole="tablist">
        <View style={{ flexDirection: 'row', gap: 2, width: '100%', maxWidth: 640 }}>
          {TABS.map((tab) => {
            const on = tab.id === current;
            return (
              <Press key={tab.id} role="tab" label={tab.label} selected={on} onPress={() => go(tab)} style={{ flex: 1 }}>
                <Clay fill={on ? 'surface' : 'transparent'} shadow={on ? 'neuSm' : null} radius={23} style={{ minHeight: 48, paddingVertical: 4, gap: 2, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={tab.icon} size={19} c={on ? 'brandInk' : 'onBrand'} />
                  <Txt v="micro" c={on ? 'brandInk' : 'onBrand'} style={{ fontFamily: 'Poppins_600SemiBold' }} numberOfLines={1} maxFontSizeMultiplier={1.1}>{tab.label}</Txt>
                </Clay>
              </Press>
            );
          })}
        </View>
      </Clay>
    </View>
  );
}

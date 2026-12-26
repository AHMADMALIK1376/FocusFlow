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
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 10, right: 10, bottom: 8 + insets.bottom, alignItems: 'center' }}>
      <Clay fill="coral" shadow="clayBrand" radius={26} style={{ padding: 3, width: '100%', maxWidth: 640 }} accessibilityRole="tablist">
        <View style={{ flexDirection: 'row', gap: 2 }}>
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

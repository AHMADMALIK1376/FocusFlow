import React, { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { alpha } from '@/theme/colour';
import { SUBJECT_COLOURS } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import Clay from '@/ui/Clay';
import Txt from '@/ui/Txt';

const [BLUE, GREEN, PURPLE] = SUBJECT_COLOURS.map((c) => c.hex);
const CELLS = [0, BLUE, 0, PURPLE, 0, 0, GREEN, 0, 0, 0, BLUE, 0, 0, PURPLE, 0, GREEN, 0, 0, BLUE, 0, 0];

// The little timetable with a light sweeping over it while a picture is read.
export default function Reading({ title }) {
  const t = useTheme();
  const [sweep] = useState(() => new Animated.Value(0));
  const [fill] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const ease = Easing.inOut(Easing.quad);
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(sweep, { toValue: 1, duration: 1200, easing: ease, useNativeDriver: true }),
      Animated.timing(sweep, { toValue: 0, duration: 1200, easing: ease, useNativeDriver: true }),
    ]));
    loop.start();
    // No real percentage is known, so the bar only slows down as it goes and never claims to be finished.
    const bar = Animated.timing(fill, { toValue: 1, duration: 8000, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    bar.start();
    return () => { loop.stop(); bar.stop(); };
  }, [sweep, fill]);
  const clear = alpha(t.c.sunEnd, 0);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24 }} accessibilityLiveRegion="polite">
      <Clay radius={24} style={{ width: 176, height: 232, padding: 16 }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6, overflow: 'hidden' }}>
          {CELLS.map((c, i) => <View key={i} style={{ width: 44, height: 26, borderRadius: 8, opacity: c ? 0.85 : 1, backgroundColor: c || alpha(t.c.ink, 0.08) }} />)}
        </View>
        <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 34, transform: [{ translateY: sweep.interpolate({ inputRange: [0, 1], outputRange: [2, 194] }) }] }}>
          <LinearGradient colors={[clear, alpha(t.c.sunEnd, 0.55), clear]} style={{ flex: 1 }} />
        </Animated.View>
      </Clay>
      <View style={{ alignSelf: 'stretch', gap: 10, paddingHorizontal: 8 }}>
        <View style={{ height: 10, borderRadius: 99, backgroundColor: alpha(t.c.ink, 0.1), overflow: 'hidden' }}>
          <Animated.View style={{ height: 10, borderRadius: 99, backgroundColor: t.c.brand, width: fill.interpolate({ inputRange: [0, 1], outputRange: ['12%', '92%'] }) }} />
        </View>
        <Txt v="section" center>{title}</Txt>
        <Txt v="bodySm" center>This takes a few seconds.</Txt>
      </View>
    </View>
  );
}

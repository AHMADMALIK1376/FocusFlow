// The opening screen, "A1 Splash, simple fade": the logo fades in and grows a little, one ring runs out of it, and it
// fades away over the first page. Android's own opening screen before it is the same colour with nothing on it.
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useTheme } from '@/theme/ThemeProvider';
import Clay from './Clay';

const SIZE = 120;
const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const RING_AT = 480;
const LEAVE_AT = 1900; // after the logo, and most of the ring

// ready: the app knows which page comes first. Until then the logo stays.
export default function Splash({ ready }) {
  const t = useTheme();
  const [gone, setGone] = useState(false);
  const [played, setPlayed] = useState(false);
  const [still, setStill] = useState(false); // "Remove animations" in the phone's settings
  const [logo] = useState(() => new Animated.Value(0));
  const [ring] = useState(() => new Animated.Value(0));
  const [leave] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const timing = (value, duration) => Animated.timing(value, { toValue: 1, duration, easing: OUT, useNativeDriver: true });
    timing(logo, 720).start();
    const timer = setTimeout(() => setPlayed(true), LEAVE_AT);
    AccessibilityInfo.isReduceMotionEnabled().then((quiet) => { if (quiet) setStill(true); else setTimeout(() => timing(ring, 1920).start(), RING_AT); }).catch(() => {});
    return () => clearTimeout(timer);
  }, [logo, ring]);
  useEffect(() => {
    if (!ready || !played) return;
    Animated.timing(leave, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start(() => setGone(true));
  }, [ready, played, leave]);
  if (gone) return null;
  return (
    <Animated.View onLayout={() => SplashScreen.hideAsync().catch(() => {})} pointerEvents={played && ready ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, { zIndex: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: t.c.canvas, opacity: leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
      {still ? null : (
        <Animated.View style={{ position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE, borderWidth: 3, borderColor: t.c.brand,
          opacity: ring.interpolate({ inputRange: [0, 0.01, 0.2, 1], outputRange: [0, 0, 0.7, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 2.6] }) }] }} />
      )}
      <Animated.View style={{ opacity: logo, transform: [{ scale: still ? 1 : Animated.add(logo.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }), leave.interpolate({ inputRange: [0, 1], outputRange: [0, 0.04] })) }] }}>
        <Clay fill="coral" shadow="clayBrand" radius={40} style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
          <Image source={require('../../assets/mark.png')} style={{ width: 68, height: 68 }} accessibilityLabel="FocusFlow" />
        </Clay>
      </Animated.View>
    </Animated.View>
  );
}

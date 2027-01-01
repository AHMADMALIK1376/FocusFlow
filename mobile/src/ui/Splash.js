// The opening screen, "A1 Splash, flying mascot": Flo flies in, lands, and spins into the logo. Then it fades away over
// the first page. Android's own opening screen before it is the same colour with nothing on it.
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Pressable, StyleSheet } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { swing, track } from '@/lib/keyframes';
import { useTheme } from '@/theme/ThemeProvider';
import Clay from './Clay';
import { FLO_LAYERS, wear } from './floArt';

// The design's timings: every key below is a percent of LENGTH. The logo stands still from 72.
const LENGTH = 6500;
const END = 76;
const ms = (time) => (time / LENGTH) * 100;
const EASE = Easing.bezier(0.45, 0.05, 0.3, 1);
const OUT = Easing.bezier(0, 0, 0.58, 1);
const IN_OUT = Easing.bezier(0.42, 0, 0.58, 1);

const TILE = 140;
const FLO = { width: 164, height: 158 };
const FLO_BOX = { ...FLO, marginLeft: -82, marginTop: -83 };

const FLY = {
  opacity: track([[0, 0], [4, 1], [53, 1], [59, 0]], EASE),
  x: track([[0, -260], [14, -120], [22, 40], [28, 0]], EASE),
  y: track([[0, -430], [14, -250], [22, -110], [28, -14], [31, 6], [35, -26], [39, 0], [50, 0], [53, 4], [59, -6]], EASE),
  turn: track([[0, -30], [14, -18], [22, 10], [28, 0], [53, 0], [59, 200]], EASE, 'deg'),
  wide: track([[0, 0.7], [14, 0.85], [22, 0.95], [28, 1], [31, 1.18], [35, 0.96], [39, 1.06], [42, 1], [50, 1], [53, 1.14], [59, 0.15]], EASE),
  tall: track([[0, 0.7], [14, 0.85], [22, 0.95], [28, 1], [31, 0.78], [35, 1.06], [39, 0.94], [42, 1], [50, 1], [53, 0.82], [59, 0.15]], EASE),
};
const FLAP = ms(220);
const WINGS = track([[0, 1], [26, 1], [33, 0]]);
const WING_LEFT = track(swing(-26, 18, FLAP, 34), IN_OUT, 'deg');
const WING_RIGHT = track(swing(18, -26, FLAP, 34), IN_OUT, 'deg');
const SWAY = track(swing(-6, 6, ms(500), 60), IN_OUT, 'deg');
const BLINK = track([[ms(2880), 1], [ms(3008), 0.08], [ms(3200), 1]], IN_OUT);

const SHADOW = { opacity: track([[14, 0], [30, 0.16], [50, 0.16], [58, 0]], OUT), scale: track([[14, 0.3], [30, 1], [50, 1], [58, 0.4]], OUT) };
const DUST = [['sageLight', -78, -8, 18], ['blush', 78, -8, 18], ['sunStart', -46, -30, 12], ['sage', 50, -30, 12]];
const puff = (to) => track([[29, 0], [33, to / 2], [46, to]], OUT);
const DUST_LOOK = { opacity: track([[29, 0], [33, 0.95], [46, 0]], OUT), scale: track([[29, 0.3], [33, 1], [46, 0.4]], OUT) };
const ring = (late) => ({ opacity: track([[55 + late, 0], [58 + late, 0.9], [72 + late, 0]], OUT), scale: track([[55 + late, 0.4], [72 + late, 2.3]], OUT) });
const RINGS = [['sunStart', ring(0)], ['sage', ring(ms(120))]];
const SPARKS = [['sunEnd', -96, -92], ['sunEnd', 98, -80], ['brand', -88, 84], ['sage', 92, 90]];
const fling = (to) => track([[56, 0], [62, to * 0.7], [78, to]], OUT);
const SPARK_LOOK = { opacity: track([[56, 0], [62, 1], [78, 0]], OUT), scale: track([[56, 0.3], [62, 1.4], [78, 0.5]], OUT) };
const LOGO = { opacity: track([[55, 0], [64, 1]], EASE), scale: track([[55, 0.2], [64, 1.1], [69, 0.98], [72, 1]], EASE), turn: track([[55, -90], [64, 8], [69, 0]], EASE, 'deg') };

// A box of this size around the middle of the screen.
const middle = (size) => ({ position: 'absolute', left: '50%', top: '50%', width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 });

const Layer = ({ xml, style }) => <Animated.View style={[StyleSheet.absoluteFill, style]}><SvgXml xml={xml} {...FLO} /></Animated.View>;

function Flying({ at }) {
  const t = useTheme();
  const wings = at(WINGS);
  return (
    <>
      <Animated.View style={[middle(120), { marginTop: 10, borderRadius: 60, backgroundColor: t.c.ink, opacity: at(SHADOW.opacity), transform: [{ scale: at(SHADOW.scale) }, { scaleY: 16 / 120 }] }]} />
      {DUST.map(([c, x, y, size]) => (
        <Animated.View key={c} style={[middle(size), { marginTop: 48, borderRadius: size, backgroundColor: t.c[c], opacity: at(DUST_LOOK.opacity), transform: [{ translateX: at(puff(x)) }, { translateY: at(puff(y)) }, { scale: at(DUST_LOOK.scale) }] }]} />
      ))}
      <Animated.View style={[middle(0), FLO_BOX, { transformOrigin: '50% 92.4%', opacity: at(FLY.opacity), transform: [{ translateX: at(FLY.x) }, { translateY: at(FLY.y) }, { rotate: at(FLY.turn) }, { scaleX: at(FLY.wide) }, { scaleY: at(FLY.tall) }] }]}>
        <Layer xml={FLO_LAYERS.wingLeft} style={{ opacity: wings, transformOrigin: '27% 57.5%', transform: [{ rotate: at(WING_LEFT) }] }} />
        <Layer xml={FLO_LAYERS.wingRight} style={{ opacity: wings, transformOrigin: '73% 57.5%', transform: [{ rotate: at(WING_RIGHT) }] }} />
        <Layer xml={wear(FLO_LAYERS.body, t.own)} />
        <Layer xml={FLO_LAYERS.tuft} style={{ transformOrigin: '50% 21.2%', transform: [{ rotate: at(SWAY) }] }} />
        <Layer xml={FLO_LAYERS.face} />
        <Layer xml={FLO_LAYERS.eyes} style={{ transformOrigin: '50% 58%', transform: [{ scaleY: at(BLINK) }] }} />
      </Animated.View>
      {RINGS.map(([c, look]) => (
        <Animated.View key={c} style={[middle(TILE), { borderRadius: TILE, borderWidth: 6, borderColor: t.c[c], opacity: at(look.opacity), transform: [{ scale: at(look.scale) }] }]} />
      ))}
      {SPARKS.map(([c, x, y]) => (
        <Animated.View key={x} style={[middle(12), { zIndex: 1, opacity: at(SPARK_LOOK.opacity), transform: [{ translateX: at(fling(x)) }, { translateY: at(fling(y)) }, { scale: at(SPARK_LOOK.scale) }] }]}>
          <Svg width={12} height={12} viewBox="0 0 100 100"><Path d="M50 0L62 38L100 50L62 62L50 100L38 62L0 50L38 38Z" fill={t.c[c]} /></Svg>
        </Animated.View>
      ))}
    </>
  );
}

// ready: the app knows which page comes first. Until then the logo stays. A tap skips the flight.
export default function Splash({ ready }) {
  const t = useTheme();
  const [gone, setGone] = useState(false);
  const [played, setPlayed] = useState(false);
  const [still, setStill] = useState(false); // "Remove animations" in the phone's settings
  const [clock] = useState(() => new Animated.Value(0));
  const [leave] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let timer;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((quiet) => {
      if (quiet) { setStill(true); timer = setTimeout(() => setPlayed(true), 900); return; }
      Animated.timing(clock, { toValue: END, duration: (END / 100) * LENGTH, easing: Easing.linear, useNativeDriver: true }).start(() => setPlayed(true));
    });
    return () => clearTimeout(timer);
  }, [clock]);
  useEffect(() => {
    if (!ready || !played) return;
    Animated.timing(leave, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start(() => setGone(true));
  }, [ready, played, leave]);
  if (gone) return null;
  const at = (keys) => clock.interpolate(keys);
  return (
    <Animated.View onLayout={() => SplashScreen.hideAsync().catch(() => {})} pointerEvents={played && ready ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, { zIndex: 10, overflow: 'hidden', backgroundColor: t.c.canvas, opacity: leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
      {still ? null : <Flying at={at} />}
      <Animated.View style={[middle(TILE), still ? null : { opacity: at(LOGO.opacity), transform: [{ scale: at(LOGO.scale) }, { rotate: at(LOGO.turn) }] }]}>
        <Clay fill="brand" shadow="clayBrand" radius={44} style={{ width: TILE, height: TILE, alignItems: 'center', justifyContent: 'center' }}>
          <Image source={require('../../assets/mark.png')} style={{ width: TILE * 0.85, height: TILE * 0.85 }} accessibilityLabel="FocusFlow" />
        </Clay>
      </Animated.View>
      <Pressable style={[StyleSheet.absoluteFill, { zIndex: 2 }]} onPress={() => clock.setValue(END)} accessibilityRole="button" accessibilityLabel="Skip the opening animation" />
    </Animated.View>
  );
}

import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { alpha, mix } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { Row } from './bits';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

// The website's folder cards: a back panel with a slanted tab, a sheet of paper that carries the label, and a
// pocket in front with the content. The pocket grows with its text, so nothing is ever cut.
const TONES = {
  coral: (c) => ({ back: mix(c.brand, c.surface, 0.22), front: mix(c.brand, c.surface, 0.34), text: 'ink', accent: 'brandInk' }),
  info: (c) => ({ back: mix(c.info, c.surface, 0.16), front: mix(c.info, c.surface, 0.28), text: 'ink', accent: 'infoInk' }),
  sage: (c) => ({ back: mix(c.success, c.surface, 0.14), front: mix(c.success, c.surface, 0.26), text: 'ink', accent: 'successInk' }),
  neutral: (c) => ({ back: mix(c.shade, c.surface, 0.5), front: c.surface, text: 'ink', accent: 'brandInk' }),
  brand: (c) => ({ back: mix(c.brand, c.surface, 0.58), front: c.brand, text: 'logo', accent: 'brand' }),
  danger: (c) => ({ back: mix(c.focus, c.surface, 0.58), front: c.focus, text: 'logo', accent: 'focus' }),
};
export const useTone = (tone) => TONES[tone](useTheme().c);

const TAB = 'M0 16V12Q0 0 12 0H84Q90 0 93.5 4.5L99 12Q102 16 108 16Z';

export default function Folder({ tone = 'coral', icon, label, badge, onPress, name, children }) {
  const t = useTheme();
  const k = useTone(tone);
  const body = (
    <View style={{ flexGrow: 1 }}>
      <Svg width={96} height={15} viewBox="0 0 112 16" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0 }}><Path d={TAB} fill={k.back} /></Svg>
      <View style={[StyleSheet.absoluteFill, { top: 14, borderRadius: 20, borderTopLeftRadius: 0, backgroundColor: k.back }]} />
      <View style={{ marginTop: 22, marginHorizontal: 10, paddingHorizontal: 10, paddingTop: 7, paddingBottom: 18, borderRadius: 10, backgroundColor: t.c.highlight }}>
        <Row style={{ gap: 6 }}>
          <Icon name={icon} size={14} c={k.accent} />
          <Txt v="overline" maxFontSizeMultiplier={1.2} style={{ flex: 1, textTransform: 'uppercase', letterSpacing: 0.2, fontSize: 11, lineHeight: 14 }}>{label}</Txt>
          {badge ? <Txt v="overline" c="muted" maxFontSizeMultiplier={1.2} style={{ letterSpacing: 0, fontSize: 11, lineHeight: 14 }}>{badge}</Txt> : null}
        </Row>
      </View>
      <View style={{ flexGrow: 1, marginTop: -12, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 14, backgroundColor: k.front, boxShadow: `0 -3px 6px -4px ${alpha(t.c.ink, 0.16)}, 0 12px 20px -12px ${alpha(t.c.shadowColor, 0.6)}` }}>{children}</View>
    </View>
  );
  return onPress ? <Press onPress={onPress} label={name || label} scale={0.985} style={{ flexGrow: 1 }}>{body}</Press> : body;
}

// The small folder at the start of a class row: the course code, a dot per credit hour and the attendance.
export function MiniFolder({ tone, code, credits, value }) {
  const t = useTheme();
  const k = useTone(tone);
  const ink = tone === 'danger' ? 'logo' : k.accent;
  return (
    <View style={{ width: 100, height: 90 }}>
      <Svg width={100} height={90} viewBox="0 0 100 90" style={StyleSheet.absoluteFill}>
        <Path d="M0 10Q0 2 8 2H31Q35 2 37.5 5.5L40 9Q41.5 11 45 11H92Q100 11 100 19V82Q100 90 92 90H8Q0 90 0 82Z" fill={k.back} />
        <Rect x={8} y={17} width={84} height={44} rx={5} fill={t.c.highlight} />
        <Rect x={0} y={30} width={100} height={60} rx={10} fill={k.front} />
      </Svg>
      <View style={{ position: 'absolute', left: 10, right: 6, top: 37 }}>
        <Row style={{ gap: 4 }}>
          {code ? <Txt v="overline" c={ink} maxFontSizeMultiplier={1} adjustsFontSizeToFit numberOfLines={1} style={{ flexShrink: 1, letterSpacing: 0, fontSize: 11, lineHeight: 14 }}>{code}</Txt> : null}
          {Array.from({ length: credits }, (_, i) => <View key={i} style={{ width: 4, height: 4, borderRadius: 4, backgroundColor: t.c[ink] }} />)}
        </Row>
        <Txt v="stat" c={ink} maxFontSizeMultiplier={1} style={{ fontSize: 25, lineHeight: 31 }}>{value}</Txt>
      </View>
    </View>
  );
}

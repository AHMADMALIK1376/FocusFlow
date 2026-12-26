import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { alpha, mix } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Row } from './bits';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

const TAB = 'M0 16V12Q0 0 12 0H84Q90 0 93.5 4.5L99 12Q102 16 108 16Z';

// tone: brand, sage, coral and sun are filled with colour, neutral is not. `color` is a subject's own colour
// instead: filled with it, or with `plain` only at the back.
function useTone(tone, color, plain) {
  const t = useTheme();
  if (!color) return t.folder[tone];
  const { surface, ink, mutedInk } = t.c;
  const accent = mix(color, ink, t.scheme === 'dark' ? 0.45 : 0.85);
  return { back: mix(color, surface, 0.26), front: plain ? surface : mix(color, surface, 0.14), ink, sub: plain ? mutedInk : ink, accent, link: plain ? mutedInk : ink };
}

const Colours = React.createContext(null);

// The website's folder card: a back panel with a slanted tab, a sheet of paper that carries the label, and a
// pocket in front with the content. The pocket grows with its text, so nothing is ever cut.
// link: the last line, at the bottom of the pocket. chip: a badge with a colour behind it.
export default function Folder({ tone = 'neutral', color, plain, icon, label, badge, chip, link, onPress, name, row, children, style }) {
  const t = useTheme();
  const k = useTone(tone, color, plain);
  const body = (
    <Colours.Provider value={k}>
      <View style={{ flexGrow: 1 }}>
        <Svg width={112} height={16} viewBox="0 0 112 16" style={{ position: 'absolute', top: 0, left: 0 }}><Path d={TAB} fill={k.back} /></Svg>
        <View style={[StyleSheet.absoluteFill, { top: 15, borderRadius: 20, borderTopLeftRadius: 0, backgroundColor: k.back }]} />
        <Row style={{ marginTop: 24, marginHorizontal: 10, paddingHorizontal: 9, paddingTop: 7, paddingBottom: 14, borderRadius: 10, gap: 6, alignItems: 'flex-start', backgroundColor: t.c.paper }}>
          {icon ? <Icon name={icon} size={14} c={t.scheme === 'dark' ? 'paperInk' : k.accent} /> : null}
          <Txt v="overline" c="paperInk" maxFontSizeMultiplier={1.2} style={{ flex: 1, fontFamily: FONT.display, textTransform: 'uppercase', letterSpacing: 0.55, fontSize: 11, lineHeight: 15 }}>{label}</Txt>
          {badge ? <Txt v="micro" c={chip ? k.accent : 'muted'} maxFontSizeMultiplier={1.2} style={[{ fontFamily: FONT.bold, fontSize: 10.5, lineHeight: 15 }, chip && { paddingHorizontal: 8, borderRadius: 99, backgroundColor: mix(k.accent, t.c.paper, 0.14) }]}>{badge}</Txt> : null}
        </Row>
        <View style={[{ flexGrow: 1, marginTop: -8, borderRadius: 18, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 15, gap: 2, backgroundColor: k.front, boxShadow: `0 -3px 6px -4px ${alpha(t.c.shade, 0.5)}, 0 12px 20px -12px ${alpha(t.c.shadowColor, 0.6)}` }, row && { flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>
          {children}
          {link ? <View style={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: 9 }}><FTxt v="link">{link}</FTxt></View> : null}
        </View>
      </View>
    </Colours.Provider>
  );
  return onPress ? <Press onPress={onPress} label={name || label} scale={0.985} style={{ flexGrow: 1 }}>{body}</Press> : body;
}

const TEXT = {
  huge: { fontFamily: FONT.display, fontSize: 34, lineHeight: 40 },
  big: { fontFamily: FONT.display, fontSize: 24, lineHeight: 29 },
  mid: { fontFamily: FONT.display, fontSize: 17, lineHeight: 21 },
  sub: { fontFamily: FONT.body, fontSize: 12, lineHeight: 17 },
  link: { fontFamily: FONT.display, fontSize: 12.5, lineHeight: 17 },
};
// Text on a folder's pocket, in the colour that reads on it.
export function FTxt({ v = 'sub', style, ...rest }) {
  const k = React.useContext(Colours);
  const c = v === 'sub' ? k.sub : v === 'link' ? k.link : k.ink;
  return <Txt v={v === 'sub' || v === 'link' ? 'caption' : 'card'} c={c} {...rest} style={[TEXT[v], v === 'link' && c === k.ink && { textDecorationLine: 'underline' }, style]} />;
}

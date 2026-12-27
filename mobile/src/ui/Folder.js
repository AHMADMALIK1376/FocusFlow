import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { alpha, mix } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Beside, Dot, Row } from './bits';
import Clay from './Clay';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

const TAB = 'M0 16V12Q0 0 12 0H84Q90 0 93.5 4.5L99 12Q102 16 108 16Z';

// tone: every one but neutral is filled with colour. `color` is a subject's own colour instead. With `plain`
// only the panel at the back has the colour.
function useTone(tone, color, plain) {
  const t = useTheme();
  if (!color) return plain ? { ...t.folder.neutral, back: t.folder[tone].back, accent: t.folder[tone].accent } : t.folder[tone];
  const { surface, ink, mutedInk } = t.c;
  const accent = mix(color, ink, t.scheme === 'dark' ? 0.45 : 0.85);
  return { back: mix(color, surface, 0.26), front: plain ? surface : mix(color, surface, 0.14), ink, sub: plain ? mutedInk : ink, accent, link: plain ? mutedInk : ink };
}

const Colours = React.createContext(null);

// The website's folder card: a back panel with a slanted tab, a sheet of paper that carries the label, and a
// pocket in front with the content. The pocket grows with its text, so nothing is ever cut.
// link: the last line, at the bottom of the pocket. chip: a badge with a colour behind it.
// action: { text, icon, label, onPress }, a small link at the end of the paper. lead: something right after the label. big: a page's main folder.
export default function Folder({ tone = 'neutral', color, plain, icon, label, lead, badge, chip, action, big, link, onPress, name, row, children, style }) {
  const t = useTheme();
  const k = useTone(tone, color, plain);
  const grow = React.useContext(Beside) ? { flexGrow: 1 } : null;
  const narrow = useWindowDimensions().width < 350;
  const [tabW, tabH] = big ? [186, 20] : [112, 16];
  const body = (
    <Colours.Provider value={k}>
      <View style={grow}>
        <Svg width={tabW} height={tabH} viewBox="0 0 112 16" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0 }}><Path d={TAB} fill={k.back} /></Svg>
        <View style={[StyleSheet.absoluteFill, { top: tabH - 1, borderRadius: 20, borderTopLeftRadius: 0, backgroundColor: k.back }]} />
        <Row style={{ marginTop: tabH + 8, marginHorizontal: 10, paddingHorizontal: narrow ? 6 : 9, paddingTop: 7, paddingBottom: 14, borderRadius: 10, gap: narrow ? 4 : 6, alignItems: 'flex-start', backgroundColor: t.c.paper }}>
          {icon ? <Icon name={icon} size={14} c={t.scheme === 'dark' ? 'paperInk' : k.accent} /> : null}
          <Txt v="overline" c="paperInk" maxFontSizeMultiplier={narrow ? 1 : 1.2} style={{ flex: lead ? undefined : 1, flexShrink: 1, fontFamily: FONT.display, textTransform: 'uppercase', letterSpacing: narrow ? 0 : 0.55, fontSize: narrow ? 10 : 11, lineHeight: 15 }}>{label}</Txt>
          {lead ? <View style={{ flex: 1, paddingTop: 5 }}>{lead}</View> : null}
          {badge ? <Txt v="micro" c={chip ? k.accent : 'muted'} maxFontSizeMultiplier={1.2} style={[{ fontFamily: FONT.bold, fontSize: 10.5, lineHeight: 15 }, chip && { paddingHorizontal: 8, borderRadius: 99, backgroundColor: mix(k.accent, t.c.paper, 0.14) }]}>{badge}</Txt> : null}
          {action ? (
            <Press onPress={action.onPress} label={action.label || action.text} hitSlop={12}>
              <Row style={{ gap: 3 }}>{action.icon ? <Icon name={action.icon} size={13} c={t.scheme === 'dark' ? 'paperInk' : k.accent} /> : null}<Txt v="micro" c={t.scheme === 'dark' ? 'paperInk' : k.accent} maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.display, fontSize: 11.5, lineHeight: 15 }}>{action.text}</Txt></Row>
            </Press>
          ) : null}
        </Row>
        <View style={[grow, { marginTop: -8, borderRadius: 18, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 15, gap: 2, backgroundColor: k.front, boxShadow: `0 -3px 6px -4px ${alpha(t.c.shade, 0.5)}, 0 12px 20px -12px ${alpha(t.c.shadowColor, 0.6)}` }, row && { flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>
          {children}
          {link ? <View style={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: 9 }}><FTxt v="link">{link}</FTxt></View> : null}
        </View>
      </View>
    </Colours.Provider>
  );
  return onPress ? <Press onPress={onPress} label={name || label} scale={0.985} style={grow}>{body}</Press> : body;
}

const TEXT = {
  huge: { fontFamily: FONT.display, fontSize: 34, lineHeight: 40 },
  big: { fontFamily: FONT.display, fontSize: 24, lineHeight: 29 },
  mid: { fontFamily: FONT.display, fontSize: 17, lineHeight: 21 },
  sub: { fontFamily: FONT.body, fontSize: 12, lineHeight: 17 },
  link: { fontFamily: FONT.display, fontSize: 12.5, lineHeight: 17 },
};
// A name with a very long word gets smaller letters, so the word stays in one piece in half a screen's width.
const fitWord = (text, width) => {
  const room = Math.floor(((width - 36) / 2 - 28) / 9); // letters that fit beside each other
  const n = Math.max(0, ...(typeof text === 'string' ? text.split(/\s+/).map((w) => w.length) : []));
  const size = Math.max(11, (TEXT.mid.fontSize * room) / n);
  return n > room ? { fontSize: size, lineHeight: size * 1.25 } : null;
};
// Text on a folder's pocket, in the colour that reads on it.
export function FTxt({ v = 'sub', style, children, ...rest }) {
  const { width } = useWindowDimensions();
  const plain = useTheme().folder.neutral;
  const k = React.useContext(Colours) || plain; // on a simple card there is no folder around it
  const size = v === 'mid' ? fitWord(children, width) : null;
  const c = v === 'sub' ? k.sub : v === 'link' ? k.link : k.ink;
  return <Txt v={v === 'sub' || v === 'link' ? 'caption' : 'card'} c={c} android_hyphenationFrequency="normal" {...rest} style={[TEXT[v], size, v === 'link' && c === k.ink && { textDecorationLine: 'underline' }, style]}>{children}</Txt>;
}

// Lists of cards mix three looks: a folder filled with colour, a folder with only its back coloured, and a simple card.
export function MixCard({ look, tone, color, label, dot, onPress, name, link, row, style, children, ...rest }) {
  const grow = React.useContext(Beside) ? { flexGrow: 1 } : null;
  if (look !== 'simple') return <Folder tone={look === 'plain' ? 'neutral' : tone} color={color} plain={look === 'plain'} label={label} onPress={onPress} name={name} link={link} row={row} style={style} {...rest}>{children}</Folder>;
  const body = (
    <Clay style={[grow, { padding: 14, gap: 2 }, style]}>
      {label ? <Row style={{ gap: 8, marginBottom: 2 }}>{dot ? <Dot color={dot} size={9} /> : null}<Txt v="caption" c="muted" style={{ flex: 1, fontFamily: FONT.bold }}>{label}</Txt></Row> : null}
      {children}
      {link ? <View style={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: 9 }}><FTxt v="link">{link}</FTxt></View> : null}
    </Clay>
  );
  return onPress ? <Press onPress={onPress} label={name} scale={0.985} style={grow}>{body}</Press> : body;
}

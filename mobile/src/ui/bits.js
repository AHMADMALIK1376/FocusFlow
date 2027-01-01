// The small shared parts of the design: cards, badges, rows, pills, switches and so on.
import React, { useEffect, useState } from 'react';
import { Animated, Easing, Image, ScrollView, View } from 'react-native';
import Svg, { Line as SvgLine, SvgXml } from 'react-native-svg';
import { usePeek } from '@/lib/data';
import { FONT, GUTTER } from '@/theme/tokens';
import { alpha, mix } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import Clay from './Clay';
import Icon from './Icon';
import Press from './Press';
import Txt, { useBigText } from './Txt';
import { floXml } from './floArt';
import { BUDDIES } from './buddies';

// True inside a card beside another one: only there does a folder grow to the height of its neighbour.
export const Beside = React.createContext(false);

export const Row = ({ style, children, ...rest }) => <View {...rest} style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;

export function Card({ tone = 'plain', style, children, onPress, label, pad = 16 }) {
  const fill = { plain: 'surface', coral: 'coral', sage: 'sage', blush: 'blush', sun: 'sun' }[tone];
  const box = <Clay fill={fill} shadow={tone === 'coral' ? 'clayBrand' : 'neu'} style={[{ padding: pad }, style]}>{children}</Clay>;
  return onPress ? <Press onPress={onPress} label={label} scale={0.985}>{box}</Press> : box;
}

const TONES = {
  brand: ['brand', 0.1, 'brandInk'], success: ['success', 0.15, 'successInk'], info: ['info', 0.15, 'infoInk'],
  warn: ['warn', 0.2, 'warnInk'], focus: ['focus', 0.15, 'focusInk'], muted: ['ink', 0.08, 'mutedInk'],
};
export function Badge({ tone = 'muted', icon, children, style }) {
  const t = useTheme();
  const [base, amount, ink] = TONES[tone] || TONES.muted;
  const colour = tone === 'sun' ? 'onSun' : tone === 'sage' ? 'onSage' : ink;
  return (
    <Clay fill={tone === 'sun' ? 'sun' : tone === 'sage' ? 'sageBtn' : mix(t.c[base], t.c.surface, amount)} shadow={null} radius={999}
      style={[{ paddingHorizontal: 12, paddingVertical: 4, alignSelf: 'flex-start' }, style]} accessible accessibilityLabel={String(children)}>
      <Row style={{ gap: 4 }}>
        {icon ? <Icon name={icon} size={14} c={colour} /> : null}
        <Txt v="overline" c={colour} style={{ letterSpacing: 0 }}>{children}</Txt>
      </Row>
    </Clay>
  );
}

export function Pill({ active, onPress, children, flex, label }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} label={label || String(children)} selected={Boolean(active)} style={flex ? { flex: 1 } : null} hitSlop={6}>
      <Clay fill={active ? 'coral' : 'surface'} shadow={active ? null : 'neuSm'} radius={999}
        style={[{ minHeight: 36, paddingVertical: 8, paddingHorizontal: flex ? 0 : 16, alignItems: 'center', justifyContent: 'center' }, active && { boxShadow: `0 6px 16px ${alpha(t.c.brand, 0.35)}` }]}>
        <Txt v="label" c={active ? 'onBrand' : 'ink'} maxFontSizeMultiplier={flex ? 1.1 : 1.4}>{children}</Txt>
      </Clay>
    </Press>
  );
}

// Pills in one row that scrolls sideways.
export function PillRow({ children }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -GUTTER }} contentContainerStyle={{ gap: 8, paddingHorizontal: GUTTER, paddingTop: 6, paddingBottom: 12 }}>
      {children}
    </ScrollView>
  );
}

// options: [{ value, label, count }]; the count is optional.
export function Segments({ value, options, onChange, label }) {
  const t = useTheme();
  return (
    <Clay shadow="neuInset" radius={20} style={{ padding: 4 }} accessibilityLabel={label}>
      <Row>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Press key={o.value} onPress={() => onChange(o.value)} label={o.count === undefined ? o.label : `${o.label}, ${o.count}`} selected={on} role="tab" style={{ flex: 1 }}>
              <Clay fill={on ? 'coral' : 'transparent'} shadow={null} radius={14}
                style={[{ minHeight: 40, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center' }, o.count !== undefined && { minHeight: 44, flexDirection: 'row', gap: 7 }, on && { boxShadow: `0 2px 6px ${alpha(t.c.brand, 0.35)}` }]}>
                <Txt v="label" c={on ? 'onBrand' : 'muted'} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} style={{ fontSize: 13 }}>{o.label}</Txt>
                {o.count === undefined ? null : <View style={{ minWidth: 20, paddingHorizontal: 6, borderRadius: 99, backgroundColor: on ? t.c.surface : alpha(t.c.ink, 0.07) }}><Txt v="micro" c={on ? 'brandInk' : 'muted'} center maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.bold, fontSize: 11.5, lineHeight: 20 }}>{o.count}</Txt></View>}
              </Clay>
            </Press>
          );
        })}
      </Row>
    </Clay>
  );
}

// A small switch between two views, with or without icons. options: [{ value, label, icon }]
export function ViewSwitch({ value, options, onChange, label }) {
  const t = useTheme();
  return (
    <Clay shadow="neuSm" radius={99} style={{ padding: 3, alignSelf: 'flex-start' }} accessibilityLabel={label}>
      <Row>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Press key={o.value} onPress={() => onChange(o.value)} label={o.label} selected={on} role="tab" hitSlop={4}>
              <Clay fill={on ? 'coral' : 'transparent'} shadow={null} radius={99} style={[{ minHeight: 36, paddingHorizontal: 13, justifyContent: 'center' }, on && { boxShadow: `0 2px 6px ${alpha(t.c.brand, 0.35)}` }]}>
                <Row style={{ gap: 5 }}>{o.icon ? <Icon name={o.icon} size={15} c={on ? 'onBrand' : 'muted'} /> : null}<Txt v="label" c={on ? 'onBrand' : 'muted'} maxFontSizeMultiplier={1.15} style={{ fontSize: 13 }}>{o.label}</Txt></Row>
              </Clay>
            </Press>
          );
        })}
      </Row>
    </Clay>
  );
}

export function Switch({ on, onChange, label, disabled }) {
  const [x] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => { Animated.timing(x, { toValue: on ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [on, x]);
  const t = useTheme();
  return (
    <Press onPress={() => onChange(!on)} label={label} role="switch" checked={Boolean(on)} disabled={disabled} hitSlop={9}>
      <Clay fill={on ? 'sageBtn' : 'surface2'} shadow="neuInset" radius={999} style={{ width: 78, height: 30, justifyContent: 'center' }}>
        <Txt style={{ position: 'absolute', fontFamily: FONT.display, fontSize: 10, lineHeight: 13, letterSpacing: 0.5, ...(on ? { left: 13 } : { right: 12 }) }} c={on ? 'onSage' : 'muted'}>
          {on ? 'ON' : 'OFF'}
        </Txt>
        <Animated.View style={{
          position: 'absolute', left: 4, width: 36, height: 22, borderRadius: 99, backgroundColor: t.c.highlight,
          boxShadow: `0 2px 6px ${alpha(t.c.shadowColor, 0.4)}`, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 34] }) }],
        }} />
      </Clay>
    </Press>
  );
}

export function CheckDot({ on, onPress, label, size = 30 }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} label={label} role="checkbox" checked={Boolean(on)} scale={0.9} hitSlop={12}>
      {on ? (
        <Clay fill="sageBtn" shadow="neuSm" radius={99} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={16} c="onSage" /></Clay>
      ) : (
        <View style={{ width: size, height: size, borderRadius: 99, borderWidth: 2, borderColor: alpha(t.c.ink, 0.22), backgroundColor: t.c.surface2 }} />
      )}
    </Press>
  );
}

// A dashed line across.
export const Dashes = ({ c, style }) => { const t = useTheme(); return <Svg height={2} style={[{ flex: 1, height: 2 }, style]}><SvgLine x1="0" y1="1" x2="100%" y2="1" stroke={c || alpha(t.c.ink, 0.2)} strokeWidth={1.5} strokeDasharray="4 4" /></Svg>; };

export const Dot = ({ color, size = 10 }) => { const t = useTheme(); return <View style={{ width: size, height: size, borderRadius: size, backgroundColor: color || t.c.muted, flexShrink: 0 }} />; };

export function IconTile({ name, fill = 'sageBtn', c = 'onSage', size = 40, radius = 16, glyph = 20, flat, children }) {
  return (
    <Clay fill={fill} shadow={flat ? null : 'neuSm'} radius={radius} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      {children || <Icon name={name} size={glyph} c={c} />}
    </Clay>
  );
}

// One line in a list: an icon tile, a title with a smaller line, and something at the end.
export function ListRow({ icon, iconFill, tile, title, sub, subNode, value, right, chevron, onPress, label, tone, style }) {
  const under = useBigText();
  const colour = tone === 'danger' ? 'brandInk' : tone === 'muted' ? 'muted' : 'ink';
  const end = (
    <>
      {value ? <Txt v="label" style={{ flexShrink: 0 }}>{value}</Txt> : null}
      {right ? <View style={under ? { alignSelf: 'flex-start', marginTop: 6 } : null}>{right}</View> : null}
    </>
  );
  const body = (
    <Row style={[{ gap: 12, minHeight: 56, padding: 12 }, style]}>
      {icon || tile ? <IconTile name={icon} fill={iconFill} c={iconFill ? colour : 'onSage'} flat={Boolean(iconFill)} radius={iconFill ? 12 : 16}>{tile}</IconTile> : null}
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        {typeof title === 'string' ? <Txt v="label" c={colour}>{title}</Txt> : title}
        {subNode || (sub ? <Txt v="caption" c="muted">{sub}</Txt> : null)}
        {under ? end : null}
      </View>
      {under ? null : end}
      {chevron ? <Icon name="chevron-right" size={18} c="muted" /> : null}
    </Row>
  );
  return onPress ? <Press onPress={onPress} label={label || [typeof title === 'string' ? title : '', sub, value].filter(Boolean).join(', ')} scale={0.985}>{body}</Press> : body;
}

export const Line = () => { const t = useTheme(); return <View style={{ height: 1, backgroundColor: alpha(t.c.ink, 0.08), marginHorizontal: 4 }} />; };

// Rows with a thin line between them, as on the Settings screens.
export function Lines({ children }) {
  const list = React.Children.toArray(children).filter(Boolean);
  return list.map((ch, i) => <React.Fragment key={ch.key || i}>{i ? <Line /> : null}{ch}</React.Fragment>);
}

export function Stepper({ steps, current }) {
  const t = useTheme();
  return (
    <Row style={{ gap: 8 }} accessibilityRole="progressbar" accessibilityLabel={`Step ${current + 1} of ${steps}`}>
      {Array.from({ length: steps }, (_, i) => (
        <View key={i} style={{ height: 6, width: i === current ? 32 : 16, borderRadius: 9, backgroundColor: i <= current ? t.c.brand : alpha(t.c.ink, 0.12) }} />
      ))}
    </Row>
  );
}

export function Skeleton({ width = '100%', height = 16, radius = 20 }) {
  const t = useTheme();
  const [o] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(o, { toValue: 0.5, duration: 1000, useNativeDriver: true }),
      Animated.timing(o, { toValue: 1, duration: 1000, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [o]);
  return <Animated.View style={{ width, height, borderRadius: radius, backgroundColor: alpha(t.c.ink, 0.08), opacity: o }} />;
}

// The mascot: the study buddy this student picked, on every page, or Flo when they picked none. `size` is the
// height (Flo is drawn 300 wide by 366 tall). `original` is always Flo, for the pages where a buddy is picked.
export function Flo({ pose = 'hello', size = 104, still, original }) {
  const { own } = useTheme();
  const mascot = usePeek('/preferences')?.data?.profile?.mascot;
  const buddy = original ? null : BUDDIES.find((b) => b.id === mascot);
  const [y] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(y, { toValue: -4, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(y, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [y, still]);
  return (
    <Animated.View style={{ transform: [{ translateY: y }] }} accessible accessibilityRole="image" accessibilityLabel={buddy ? `${buddy.name}, your study buddy` : 'Flo, the FocusFlow buddy'}>
      {buddy ? <Image source={buddy.image} style={{ width: size, height: size }} resizeMode="contain" /> : <SvgXml xml={floXml(pose, own)} width={(size * 300) / 366} height={size} />}
    </Animated.View>
  );
}

// A big number under a small name, two beside each other in a card.
export const Figure = ({ label, value, unit, sub, c }) => (
  <View style={{ flex: 1, minWidth: 0, alignSelf: 'flex-start' }} accessible accessibilityLabel={`${label}: ${value} ${unit}${sub ? `, ${sub}` : ''}`}>
    <Txt v="micro" c="muted" style={{ fontFamily: FONT.display, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Txt>
    <Row style={{ flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}><Txt v="stat" c={c} style={{ fontSize: 30, lineHeight: 37 }}>{value}</Txt><Txt v="caption" style={{ fontFamily: FONT.bold }}>{unit}</Txt></Row>
    {sub ? <Txt v="caption" c="muted">{sub}</Txt> : null}
  </View>
);

export function EmptyState({ pose = 'book', size = 104, title, text, compact }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: compact ? 12 : 24, paddingHorizontal: compact ? 8 : 24 }}>
      <Flo pose={pose} size={compact ? 64 : size} />
      <Txt v="card" center style={{ marginTop: compact ? 8 : 14 }}>{title}</Txt>
      {text ? <Txt v="bodySm" c="muted" center style={{ marginTop: 4, maxWidth: 320 }}>{text}</Txt> : null}
    </View>
  );
}

// The student's picture: a photo, or their study buddy.
export function Avatar({ name, profile, size = 44 }) {
  const t = useTheme();
  const photo = profile?.avatarUrl;
  const buddy = BUDDIES.find((b) => b.id === profile?.mascot);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.34, overflow: 'hidden', backgroundColor: t.c.surface, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={name}>
      {photo || buddy ? <Image source={photo ? { uri: photo } : buddy.image} style={{ width: size, height: size }} resizeMode={photo ? 'cover' : 'contain'} /> : <Flo size={size * 0.86} still original />}
    </View>
  );
}

export function Logo({ size = 50, withName, name = 'FocusFlow' }) {
  return (
    <Row style={{ gap: 12, minWidth: 0, flexShrink: 1 }}>
      <Clay fill="coral" shadow="clayBrand" radius={size * 0.3} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={require('../../assets/mark.png')} style={{ width: size * 0.85, height: size * 0.85 }} accessibilityLabel="FocusFlow" />
      </Clay>
      {withName ? <Txt v="card" style={{ flexShrink: 1 }}>{name}</Txt> : null}
    </Row>
  );
}

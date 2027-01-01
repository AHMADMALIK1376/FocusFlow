import React, { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { alpha, mix } from '@/theme/colour';
import { FONT, GUTTER } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Row } from './bits';
import { RoundButton } from './Button';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

// A small outlined link, for what a page can do. name: what a screen reader says, when the label is short.
export function ActionLink({ icon = 'plus', label, name, onPress, style }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} label={name || label} hitSlop={{ top: 7, bottom: 7 }}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 34, paddingHorizontal: 11, borderRadius: 99, borderWidth: 1.5, borderColor: mix(t.c.brand, t.c.surface, 0.55) }, style]}>
      {icon ? <Icon name={icon} size={14} c="brandInk" /> : null}
      <Txt v="caption" c="brandInk" style={{ flexShrink: 1, fontFamily: FONT.bold }}>{label}</Txt>
    </Press>
  );
}

// The actions beside a page's title: the main one as a small link, the others behind three dots.
// main: what ActionLink takes. more: [{ icon, label, onPress }].
export default function HeadActions({ main, more = [] }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const dots = useRef(null);
  const [at, setAt] = useState(null); // where the open menu goes
  const close = () => setAt(null);
  const open = () => dots.current?.measure((x, y, w, h, left, top) => setAt({ top: top + h + 8, right: Math.max(GUTTER, width - left - w) }));
  return (
    <Row style={{ gap: 8 }}>
      <ActionLink {...main} />
      {more.length ? <View ref={dots} collapsable={false}><RoundButton icon="ellipsis" size={36} label="More" onPress={open} /></View> : null}
      <Modal visible={Boolean(at)} transparent animationType="fade" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
        <View accessibilityViewIsModal style={[{ position: 'absolute', minWidth: 190, padding: 6, borderRadius: 20, backgroundColor: t.c.surface, boxShadow: `0px 14px 34px ${alpha(t.scheme === 'dark' ? t.c.shade : t.c.ink, 0.25)}` }, at]}>
          {more.map((m) => (
            <Press key={m.label} label={m.label} onPress={() => { close(); m.onPress(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingLeft: 10, paddingRight: 16 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: mix(t.c.brand, t.c.surface, 0.13) }}><Icon name={m.icon} size={17} c="brandInk" /></View>
              <Txt v="label" style={{ fontFamily: FONT.bold }}>{m.label}</Txt>
            </Press>
          ))}
        </View>
      </Modal>
    </Row>
  );
}

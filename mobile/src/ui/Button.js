import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import Clay from './Clay';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

const KINDS = {
  primary: { fill: 'coral', shadow: 'clayBrand', ink: 'onBrand', strong: true },
  neu: { fill: 'surface', shadow: 'neuSm', ink: 'ink' },
  soft: { fill: 'sageBtn', shadow: 'neuSm', ink: 'onSage' },
  sun: { fill: 'sun', shadow: 'sun', ink: 'onSun', strong: true },
  quiet: { fill: 'surface2', shadow: null, ink: 'mutedInk', strong: true },
  danger: { fill: 'focus', shadow: 'danger', ink: 'onFocus', strong: true },
  ghost: { fill: 'transparent', shadow: null, ink: 'ink' },
};
const SIZES = { win: { h: 42, px: 16, fs: 14, gap: 6, icon: 16 }, sm: { h: 36, px: 16, fs: 14, gap: 6, icon: 16 }, md: { h: 48, px: 24, fs: 14, gap: 8, icon: 18 }, lg: { h: 52, px: 24, fs: 16, gap: 10, icon: 20 } };

export default function Button({ kind = 'primary', size = 'lg', icon, busy, disabled, onPress, children, ink, fill, tight, style, label }) {
  const t = useTheme();
  const k = KINDS[kind];
  const s = SIZES[size];
  const colour = ink || k.ink;
  const fontSize = size === 'lg' && !k.strong ? 14 : s.fs;
  return (
    <Press onPress={onPress} disabled={disabled || busy} label={label || (typeof children === 'string' ? children : undefined)} style={style}
      hitSlop={size === 'sm' ? 6 : undefined} accessibilityHint={busy ? 'Working' : undefined}>
      <Clay fill={fill || k.fill} shadow={fill ? 'neuSm' : k.shadow} radius={24} style={{ minHeight: s.h, paddingHorizontal: tight ? 8 : s.px, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: s.gap, paddingVertical: 6 }}>
          {busy ? <ActivityIndicator size="small" color={t.c[colour]} /> : icon ? <Icon name={icon} size={s.icon} c={colour} /> : null}
          <Txt v="label" c={colour} center
            style={{ flexShrink: 1, fontSize, fontFamily: k.strong ? FONT.display : FONT.bold }}>
            {children}
          </Txt>
        </View>
      </Clay>
    </Press>
  );
}

// A small round button: edit, delete, run again.
export function RoundButton({ icon, label, onPress, size = 38, fill = 'surface', c = 'ink', disabled }) {
  return (
    <Press onPress={onPress} label={label} scale={0.93} hitSlop={6} disabled={disabled}>
      <Clay fill={fill} shadow="neuSm" radius={99} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={17} c={c} /></Clay>
    </Press>
  );
}

export function IconButton({ icon, label, onPress, size = 20 }) {
  return (
    <Press onPress={onPress} label={label} scale={0.95}>
      <Clay shadow="neuSm" radius={18} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={size} c="brandInk" />
      </Clay>
    </Press>
  );
}

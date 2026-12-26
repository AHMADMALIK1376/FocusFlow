import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import Clay from './Clay';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

const KINDS = {
  primary: { fill: 'coral', shadow: 'clayBrand', ink: 'onBrand', caps: true },
  neu: { fill: 'surface', shadow: 'neuSm', ink: 'ink' },
  soft: { fill: 'sageBtn', shadow: 'neuSm', ink: 'onSage' },
  sun: { fill: 'sun', shadow: 'sun', ink: 'onSun', caps: true },
  danger: { fill: 'focus', shadow: 'danger', ink: 'onFocus', caps: true },
  ghost: { fill: 'transparent', shadow: null, ink: 'ink' },
};
const SIZES = { sm: { h: 36, px: 16, fs: 14, gap: 6, icon: 16 }, md: { h: 48, px: 24, fs: 14, gap: 8, icon: 18 }, lg: { h: 56, px: 24, fs: 16, gap: 10, icon: 20 } };

export default function Button({ kind = 'primary', size = 'lg', icon, busy, disabled, onPress, children, ink, tight, style, label }) {
  const t = useTheme();
  const k = KINDS[kind];
  const s = SIZES[size];
  const colour = ink || k.ink;
  const fontSize = size === 'lg' && !k.caps ? 14 : s.fs;
  return (
    <Press onPress={onPress} disabled={disabled || busy} label={label || (typeof children === 'string' ? children : undefined)} style={style}
      hitSlop={size === 'sm' ? 6 : undefined} accessibilityHint={busy ? 'Working' : undefined}>
      <Clay fill={k.fill} shadow={k.shadow} radius={20} style={{ minHeight: s.h, paddingHorizontal: tight ? 8 : s.px, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: s.gap, paddingVertical: 6 }}>
          {busy ? <ActivityIndicator size="small" color={t.c[colour]} /> : icon ? <Icon name={icon} size={s.icon} c={colour} /> : null}
          <Txt v="label" c={colour} center
            style={{ flexShrink: 1, fontSize, fontFamily: k.caps ? FONT.display : FONT.bold, ...(k.caps ? { textTransform: 'uppercase', letterSpacing: fontSize * 0.05 } : null) }}>
            {children}
          </Txt>
        </View>
      </Clay>
    </Press>
  );
}

export function IconButton({ icon, label, onPress, size = 20 }) {
  return (
    <Press onPress={onPress} label={label} scale={0.95}>
      <Clay shadow="neuSm" radius={20} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={size} />
      </Clay>
    </Press>
  );
}

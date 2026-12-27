import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/theme/ThemeProvider';

const TOP_LEFT = { x: 0.3, y: 0 };
const BOTTOM_RIGHT = { x: 0.7, y: 1 };

const GRADS = {
  coral: ['heroStart', 'brand'],
  sage: ['sageCardA', 'sageCardB'],
  sageBtn: ['sageLight', 'sage'],
  blush: ['blushLight', 'blush'],
  blushFade: ['blushLight', 'surface'],
  snapBlush: ['snapBlushA', 'snapBlushB'],
  sun: ['sunStart', 'sunEnd'],
  habit: ['habitDoneA', 'habitDoneB'],
};

// A clay surface: a fill (colour token, any colour, or one of the design's gradients) with a soft shadow.
// The gradient sits in its own layer so the inner highlights are painted over it.
export default function Clay({ fill = 'surface', shadow = 'neu', radius = 28, style, children, ...rest }) {
  const t = useTheme();
  const grad = GRADS[fill];
  const round = { borderRadius: radius };
  return (
    <View {...rest} style={[round, shadow && { boxShadow: outer(t.shadow[shadow]) }, style]}>
      {grad ? (
        <LinearGradient colors={grad.map((k) => t.c[k])} start={TOP_LEFT} end={BOTTOM_RIGHT} style={[StyleSheet.absoluteFill, round]} />
      ) : (
        <View style={[StyleSheet.absoluteFill, round, { backgroundColor: t.c[fill] || fill }]} />
      )}
      {shadow ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, round, { boxShadow: inner(t.shadow[shadow]) }]} /> : null}
      {children}
    </View>
  );
}

const parts = (s) => String(s || '').split(/,(?![^(]*\))/).map((x) => x.trim()).filter(Boolean);
export const outer = (s) => parts(s).filter((x) => !x.startsWith('inset')).join(', ') || undefined;
export const inner = (s) => parts(s).filter((x) => x.startsWith('inset')).join(', ') || undefined;

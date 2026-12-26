import React from 'react';
import { View } from 'react-native';
import { Logo, Row } from '@/ui/bits';
import Decor from '@/ui/Decor';
import Press from '@/ui/Press';
import Screen from '@/ui/Screen';
import Txt from '@/ui/Txt';

// The frame of the signed-out screens: logo, Flo in the corner, heading, fields, and the buttons at the end.
export default function AuthFrame({ pose, tone, title, text, top = 72, children, foot }) {
  return (
    <Screen decor={<Decor pose={pose} tone={tone} />}>
      <Row><Logo withName /></Row>
      <View style={{ marginTop: top, gap: 8 }}>
        <Txt v="screen" style={{ fontSize: 28, lineHeight: 34 }} accessibilityRole="header">{title}</Txt>
        {text ? <Txt>{text}</Txt> : null}
      </View>
      <View style={{ gap: 16 }}>{children}</View>
      <View style={{ flex: 1 }} />
      <View style={{ gap: 12 }}>{foot}</View>
    </Screen>
  );
}

export const Problem = ({ children }) => (children ? <Txt v="label" c="focusInk" accessibilityLiveRegion="polite">{children}</Txt> : null);

export const TextLink = ({ children, onPress, disabled, style }) => (
  <Press onPress={onPress} disabled={disabled} label={String(children)} role="link" hitSlop={12} style={style}>
    <Txt v="bodySm" style={{ fontFamily: 'Nunito_800ExtraBold', textDecorationLine: 'underline' }}>{children}</Txt>
  </Press>
);

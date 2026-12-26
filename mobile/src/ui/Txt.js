import React from 'react';
import { Text, useWindowDimensions } from 'react-native';
import { TYPE } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

// The phone's text size is turned up: things that sit side by side then go under each other.
export const useBigText = () => useWindowDimensions().fontScale > 1.2;

// Headings are large already, so they grow less with the phone's text size.
const HEAD = ['hero', 'screen', 'title', 'stat', 'section', 'card', 'head'];

// Every piece of text. `v` is a type style from the design (card, body, caption...), `c` a colour token.
export default function Txt({ v = 'body', c = 'ink', center, style, children, ...rest }) {
  const t = useTheme();
  return (
    <Text maxFontSizeMultiplier={HEAD.includes(v) ? 1.15 : 1.4} {...rest} style={[TYPE[v], { color: t.c[c] || c, minWidth: 0 }, center && { textAlign: 'center' }, style]}>
      {children}
    </Text>
  );
}

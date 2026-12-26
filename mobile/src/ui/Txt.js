import React from 'react';
import { Text } from 'react-native';
import { TYPE } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

// Every piece of text. `v` is a type style from the design (card, body, caption...), `c` a colour token.
export default function Txt({ v = 'body', c = 'ink', center, style, children, ...rest }) {
  const t = useTheme();
  return (
    <Text maxFontSizeMultiplier={1.4} {...rest} style={[TYPE[v], { color: t.c[c] || c }, center && { textAlign: 'center' }, style]}>
      {children}
    </Text>
  );
}

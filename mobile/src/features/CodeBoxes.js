import React, { useRef, useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { CODE_LENGTH as LENGTH } from '@/lib/forms';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import Clay from '@/ui/Clay';
import Txt from '@/ui/Txt';

// Boxes drawn over one real text field, so pasting and Android's code suggestion work.
export default function CodeBoxes({ value, onChange, autoFocus }) {
  const t = useTheme();
  const ref = useRef(null);
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'center' }} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: LENGTH }, (_, i) => {
          const on = focused && i === Math.min(value.length, LENGTH - 1);
          return (
            <View key={i} style={{ flex: 1, maxWidth: 56, borderRadius: 24, borderWidth: 2, padding: 2, borderColor: on ? t.c.ring : 'transparent' }}>
              <Clay fill={on ? 'surface' : 'sageLight'} shadow="neuSm" radius={20} style={{ height: 56, alignItems: 'center', justifyContent: 'center' }}>
                <Txt style={{ fontFamily: FONT.displaySemi, fontSize: 26, lineHeight: 32 }} maxFontSizeMultiplier={1.1}>{value[i] || ''}</Txt>
              </Clay>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(x) => onChange(x.replace(/\D/g, '').slice(0, LENGTH))}
        keyboardType="number-pad"
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        autoFocus={autoFocus}
        caretHidden
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={`${LENGTH}-digit code`}
        style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, color: 'transparent', opacity: 0.02, fontSize: 24 }, Platform.OS === 'web' && { outlineStyle: 'none' }]}
      />
    </View>
  );
}

// Seconds left before another code can be asked for.
export function useCooldown(seconds = 30) {
  const [left, setLeft] = useState(seconds);
  React.useEffect(() => {
    if (left <= 0) return undefined;
    const x = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(x);
  }, [left]);
  return [left, () => setLeft(seconds)];
}

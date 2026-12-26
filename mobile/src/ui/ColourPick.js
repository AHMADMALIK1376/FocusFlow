import React from 'react';
import { View } from 'react-native';
import { onColour } from '@/theme/colour';
import { LIGHT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Row } from './bits';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

// Round colours to pick from. options: [{ name, hex }]. A saved colour that is not in the list is added at the end.
export default function ColourPick({ value, options, onChange }) {
  const t = useTheme();
  const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
  const list = !value || options.some((c) => same(c.hex, value)) ? options : [...options, { name: 'Current colour', hex: value }];
  return (
    <View style={{ gap: 8 }}>
      <Txt v="label">Colour</Txt>
      <Row style={{ flexWrap: 'wrap', gap: 6 }}>
        {list.map((c) => {
          const on = same(c.hex, value);
          return (
            <Press key={c.hex} label={c.name} selected={on} onPress={() => onChange(c.hex)} style={{ padding: 2, borderRadius: 99, borderWidth: 3, borderColor: on ? t.c.ink : 'transparent' }}>
              <View style={{ width: 38, height: 38, borderRadius: 99, backgroundColor: c.hex, alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" c={onColour(c.hex, t.c.onBrand, LIGHT.c.logo)} /> : null}</View>
            </Press>
          );
        })}
      </Row>
    </View>
  );
}

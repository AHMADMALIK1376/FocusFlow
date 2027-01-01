import React from 'react';
import { View } from 'react-native';
import { onColour } from '@/theme/colour';
import { LIGHT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Row } from './bits';
import { Label } from './Field';
import Icon from './Icon';
import Press from './Press';

// Round colours to pick from, six in a row. options: [{ name, hex }]. A saved colour that is not in the list is added at the end.
// label={null} leaves the name out. children: something between the name and the colours.
export default function ColourPick({ value, options, onChange, label = 'Colour', children }) {
  const t = useTheme();
  const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
  const list = !value || options.some((c) => same(c.hex, value)) ? options : [...options, { name: 'Current colour', hex: value }];
  return (
    <View>
      <Label>{label}</Label>
      {children}
      <Row style={{ flexWrap: 'wrap', rowGap: 4 }}>
        {list.map((c) => {
          const on = same(c.hex, value);
          return (
            <View key={c.hex} style={{ width: '16.66%', alignItems: 'center' }}>
              <Press label={c.name} selected={on} onPress={() => onChange(c.hex)} style={{ padding: 2, borderRadius: 99, borderWidth: 2, borderColor: on ? t.c.ring : 'transparent' }}>
                <View style={{ width: 32, height: 32, borderRadius: 99, backgroundColor: c.hex, alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" size={18} c={onColour(c.hex, t.c.onBrand, LIGHT.c.logo)} /> : null}</View>
              </Press>
            </View>
          );
        })}
      </Row>
    </View>
  );
}

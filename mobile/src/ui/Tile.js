import React from 'react';
import { View } from 'react-native';
import Clay from './Clay';
import { IconTile } from './bits';
import Press from './Press';
import Txt from './Txt';

// The number tiles: an icon (or a ring), a big value and a small label.
export default function Tile({ icon, value, label, sub, fill = 'surface', center, ring, onPress, valueSize = 22, name, pad = 16 }) {
  const on = fill === 'coral' ? 'onBrand' : fill === 'sage' ? 'ink' : null;
  const body = (
    <Clay fill={fill} shadow={fill === 'coral' ? 'clayBrand' : 'neu'} style={{ flexGrow: 1, padding: pad, alignItems: center || ring ? 'center' : 'flex-start', justifyContent: center ? 'center' : 'flex-start' }}>
      {ring || (icon ? <IconTile name={icon} glyph={18} fill={fill === 'surface' ? 'sageBtn' : 'surface'} c={fill === 'surface' ? 'onSage' : 'ink'} /> : null)}
      {value != null ? <Txt v="stat" c={on || 'ink'} center={center} style={{ fontSize: valueSize, lineHeight: valueSize * 1.28, marginTop: icon ? 12 : 0 }}>{value}</Txt> : null}
      <Txt v="overline" c={on || 'muted'} center={center || Boolean(ring)} style={{ textTransform: 'uppercase', letterSpacing: pad < 16 ? 0 : 0.6, ...(pad < 16 ? { fontSize: 10.5 } : {}), marginTop: ring || center ? 8 : 2 }} maxFontSizeMultiplier={pad < 16 ? 1.1 : 1.4}>{label}</Txt>
      {sub ? <Txt v="micro" c={on || 'muted'} center={Boolean(ring)} style={{ marginTop: 2 }}>{sub}</Txt> : null}
    </Clay>
  );
  return onPress ? <Press onPress={onPress} label={name || [value, label, sub].filter(Boolean).join(', ')} style={{ flexGrow: 1 }}>{body}</Press> : <View style={{ flexGrow: 1 }} accessible accessibilityLabel={name}>{body}</View>;
}

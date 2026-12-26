import React from 'react';
import { View } from 'react-native';
import { alpha, mix } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import Clay from './Clay';
import Press from './Press';
import Txt from './Txt';

const bold = { fontFamily: 'Poppins_600SemiBold' };

// Upright bars. items: [{ key, label, value (0-100), text, color, onPress, name }]
//  tube: each bar fills a round tube (Progress); limit: a dashed line across at that percent (Attendance).
export default function Bars({ items, height = 160, barWidth = 40, radius = 14, tube, limit, limitText, gap = 8, fill, amount = 0.62, label }) {
  const t = useTheme();
  const foot = 24;
  const inside = height - foot;
  return (
    <View style={{ height, flexDirection: 'row', justifyContent: tube ? 'center' : 'space-between', gap }} accessible={!items.some((x) => x.onPress)} accessibilityLabel={label}>
      {items.map((x) => {
        const h = Math.max(x.value > 0 ? 6 : 0, (Math.min(100, x.value) / 100) * (inside - (tube ? 0 : 20)));
        const roomy = h >= 34;
        const paint = mix(x.color || (fill && t.c[fill]) || t.c.brand, t.c.surface, amount);
        const bar = tube ? (
          <Clay fill="surface2" shadow="neuInset" radius={99} style={{ width: 52, height: inside, justifyContent: 'flex-end', overflow: 'hidden' }}>
            <View style={{ height: `${Math.max(16, x.value)}%`, borderRadius: 99, backgroundColor: paint, alignItems: 'center' }}><Txt v="label" style={{ marginTop: 10 }} maxFontSizeMultiplier={1.1}>{x.text}</Txt></View>
          </Clay>
        ) : (
          <>
            {!limit || !roomy ? <Txt v="caption" style={[bold, { marginBottom: 6 }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>{x.text}</Txt> : null}
            <View style={{ width: '100%', maxWidth: barWidth, height: h, borderTopLeftRadius: radius, borderTopRightRadius: radius, borderBottomLeftRadius: limit ? 8 : radius, borderBottomRightRadius: limit ? 8 : radius, backgroundColor: paint, alignItems: 'center' }}>
              {limit && roomy ? <Txt v="caption" style={[bold, { marginTop: 8 }]} maxFontSizeMultiplier={1.1}>{x.text}</Txt> : null}
            </View>
          </>
        );
        const cell = (
          <View style={{ height, alignItems: 'center', justifyContent: 'flex-end' }}>
            {bar}
            <View style={{ height: foot, justifyContent: 'flex-end' }}><Txt v="micro" c="muted" style={bold} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>{x.label}</Txt></View>
          </View>
        );
        const style = tube ? { width: 76 } : { flex: 1, minWidth: 0 };
        return x.onPress ? <Press key={x.key} onPress={x.onPress} label={x.name} style={style}>{cell}</Press> : <View key={x.key} style={style}>{cell}</View>;
      })}
      {limit ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: foot + (limit / 100) * (inside - 20), height: 2, borderTopWidth: 2, borderStyle: 'dashed', borderColor: alpha(t.c.ink, 0.35) }}>
          <Txt v="micro" c="muted" style={[bold, { position: 'absolute', left: 0, top: -19 }]}>{limitText}</Txt>
        </View>
      ) : null}
    </View>
  );
}

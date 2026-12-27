import React from 'react';
import { Image, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Flo, Row } from '@/ui/bits';
import { BUDDIES } from '@/ui/buddies';
import Clay from '@/ui/Clay';
import Press from '@/ui/Press';
import Txt from '@/ui/Txt';

// Flo on top, the other buddies in threes. value: a buddy's id, or null for Flo.
export default function BuddyPicker({ value, onChange, names }) {
  const t = useTheme();
  const ring = (on, radius) => ({ borderRadius: radius, borderWidth: 2, padding: 2, borderColor: on ? t.c.brand : 'transparent' });
  return (
    <View style={{ gap: 12 }}>
      <Press onPress={() => onChange(null)} label="Flo, the FocusFlow original" selected={!value} style={[ring(!value, 32), { margin: -4 }]} scale={0.985}>
        <Clay fill={t.c.sageLight} shadow={null} style={{ paddingVertical: 12, paddingHorizontal: 20 }}>
          <Row style={{ gap: 20 }}>
            <Flo pose="love" size={104} still original />
            <View style={{ flex: 1, gap: 4 }}>
              <Txt v="section" style={{ fontSize: 22 }}>Flo</Txt>
              <Txt v="bodySm">The FocusFlow original</Txt>
            </View>
          </Row>
        </Clay>
      </Press>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }} accessibilityLabel="Study buddies">
        {BUDDIES.map((b) => {
          const on = b.id === value;
          return (
            <View key={b.id} style={{ width: '33.33%', paddingHorizontal: 4 }}>
              <Press onPress={() => onChange(b.id)} label={b.name} selected={on} style={ring(on, 32)}>
                <Clay fill={on ? t.c.sageLight : 'surface'} shadow="neuSm" style={{ height: 88, alignItems: 'center', justifyContent: 'center' }}>
                  <Image source={b.image} style={{ width: 72, height: 72, position: 'relative' }} resizeMode="contain" />
                </Clay>
              </Press>
              {names ? <Txt v="caption" center style={{ marginTop: 4 }}>{b.name}</Txt> : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

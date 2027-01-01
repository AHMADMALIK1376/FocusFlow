import React from 'react';
import { View } from 'react-native';
import { APP_PALETTES, CUSTOM, DEFAULT_PALETTE } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge, Card, Row, Segments } from '@/ui/bits';
import Press from '@/ui/Press';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import Txt from '@/ui/Txt';
import Clay, { outer } from '@/ui/Clay';

const MODES = [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }];
const GROUPS = [['soft', 'Soft'], ['bold', 'Bold'], ['dark', 'Dark']];

export default function Appearance() {
  const t = useTheme();
  const { look, change } = t;
  const isDark = (id) => (id === CUSTOM ? t.scheme === 'dark' : APP_PALETTES.find((p) => p.id === id)?.group === 'dark');
  // Only Coral Cream is drawn both light and dark. Every other palette is one or the other, so choosing one
  // sets the mode, and choosing the other mode goes back to Coral Cream.
  const setMode = (mode) => change({ mode, palette: look.palette !== DEFAULT_PALETTE && mode !== 'system' && isDark(look.palette) === (mode === 'dark') ? look.palette : DEFAULT_PALETTE });
  const setPalette = (id) => change({ palette: id, mode: id === DEFAULT_PALETTE ? 'light' : isDark(id) ? 'dark' : 'light' });

  // Colours mixed on the website have no tile of their own in the list, so they get one.
  const groups = GROUPS.map(([group, title]) => [group, title, APP_PALETTES.filter((p) => p.group === group)]);
  if (look.palette === CUSTOM) groups.unshift(['own', 'From the website', [{ id: CUSTOM, name: 'Your colours', background: t.c.canvas, brand: t.c.brand, text: t.c.ink }]]);

  return (
    <Screen logo onRefresh={null} head={<BackHeader title="Appearance" />}>
      <Segments label="Mode" value={look.mode} options={MODES} onChange={setMode} />
      <Card tone="sage" pad={20}>
        <View style={{ gap: 12 }}>
          <Txt v="overline" style={{ textTransform: 'uppercase' }}>Preview</Txt>
          <Row style={{ justifyContent: 'space-between', gap: 12 }}><Txt v="card" style={{ fontSize: 18, flex: 1 }}>Database Systems</Txt><Badge tone="brand" style={{ alignSelf: 'center' }}>On now</Badge></Row>
          <Clay fill="coral" shadow="clayBrand" radius={20} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="label" c="onBrand" style={{ fontFamily: 'Fredoka_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.7 }}>Mark attended</Txt>
          </Clay>
        </View>
      </Card>
      <Txt v="bodySm" style={{ paddingHorizontal: 4 }}>Your colour is the same here and on the website. Flo, the logo, notifications and emails use it too. The app icon changes when you leave the app. To mix your own colours, use the website.</Txt>
      {groups.map(([group, title, list]) => (
        <Section key={group} title={title}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, marginHorizontal: -4 }}>
            {list.map((p) => {
              const on = p.id === look.palette;
              return (
                <Press key={p.id} onPress={() => p.id !== CUSTOM && setPalette(p.id)} label={p.name} selected={on} style={{ width: '33.33%', paddingHorizontal: 2, gap: 4 }}>
                  <View style={{ borderRadius: 24, borderWidth: 2, padding: 2, borderColor: on ? t.c.brand : 'transparent' }}>
                    <Clay fill={p.background} shadow={null} radius={20} style={{ height: 56, overflow: 'hidden', boxShadow: outer(t.shadow.neuSm) }}>
                      <Row style={{ flex: 1, justifyContent: 'flex-end' }}>
                        <View style={{ width: '25%', height: '100%', backgroundColor: p.brand }} />
                        <View style={{ width: '25%', height: '100%', backgroundColor: p.text }} />
                      </Row>
                    </Clay>
                  </View>
                  <Txt v="caption" center>{p.name}</Txt>
                </Press>
              );
            })}
          </View>
        </Section>
      ))}
    </Screen>
  );
}

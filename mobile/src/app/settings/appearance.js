import React from 'react';
import { View } from 'react-native';
import { APP_PALETTES, DEFAULT_PALETTE } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge, Card, Row, Segments } from '@/ui/bits';
import Press from '@/ui/Press';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';
import Clay, { outer } from '@/ui/Clay';

const MODES = [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }];
const GROUPS = [['soft', 'Soft'], ['bold', 'Bold'], ['dark', 'Dark']];

export default function Appearance() {
  const t = useTheme();
  const { look, change } = t;
  const isDark = (id) => APP_PALETTES.find((p) => p.id === id)?.group === 'dark';
  // Only Coral Cream is drawn both light and dark. Every other palette is one or the other, so choosing one
  // sets the mode, and choosing the other mode goes back to Coral Cream.
  const setMode = (mode) => change({ mode, palette: look.palette !== DEFAULT_PALETTE && mode !== 'system' && isDark(look.palette) === (mode === 'dark') ? look.palette : DEFAULT_PALETTE });
  const setPalette = (id) => change({ palette: id, mode: id === DEFAULT_PALETTE ? 'light' : isDark(id) ? 'dark' : 'light' });

  return (
    <Screen onRefresh={null} head={<View style={{ gap: 20 }}><TopBar plain /><BackHeader title="Appearance" /></View>}>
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
      <Txt v="bodySm" style={{ paddingHorizontal: 4 }}>Custom colours and fonts stay on the web for now.</Txt>
      {GROUPS.map(([group, title]) => (
        <Section key={group} title={title} small>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, marginHorizontal: -4 }}>
            {APP_PALETTES.filter((p) => p.group === group).map((p) => {
              const on = p.id === look.palette;
              return (
                <Press key={p.id} onPress={() => setPalette(p.id)} label={p.name} selected={on} style={{ width: '33.33%', paddingHorizontal: 2, gap: 4 }}>
                  <View style={{ borderRadius: 24, borderWidth: 2, padding: 2, borderColor: on ? t.c.brand : 'transparent' }}>
                    <Clay fill={p.background} shadow={null} radius={20} style={{ height: 56, overflow: 'hidden', boxShadow: outer(t.shadow.neuSm) }}>
                      <Row style={{ flex: 1, justifyContent: 'flex-end' }}>
                        <View style={{ width: '25%', height: '100%', backgroundColor: p.brand }} />
                        <View style={{ width: '25%', height: '100%', backgroundColor: p.text }} />
                      </Row>
                    </Clay>
                  </View>
                  <Txt v="caption" center numberOfLines={1}>{p.name}</Txt>
                </Press>
              );
            })}
          </View>
        </Section>
      ))}
    </Screen>
  );
}

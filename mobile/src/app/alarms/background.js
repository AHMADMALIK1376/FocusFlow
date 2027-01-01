import React from 'react';
import { Image, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { changeAlarms, DEFAULTS, KINDS, supported, tryAlarm, useAlarms } from '@/lib/alarms';
import { usePrefs } from '@/lib/prefs';
import { alpha } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, Flo, Lines, ListRow, Row } from '@/ui/bits';
import { BUDDIES } from '@/ui/buddies';
import Clay from '@/ui/Clay';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen, { BackHeader } from '@/ui/Screen';
import Txt from '@/ui/Txt';

const LOOKS = [{ value: 'coral', label: 'Your colour' }, { value: 'plain', label: 'Plain' }];
const ALL = [{ kind: 'wake', title: 'Wake-up', doing: 'Beats the drums' }, ...['class', 'deadline', 'exam', 'digest', 'attendance', 'marks', 'routine', 'lms', 'checkin'].map((kind) => KINDS.find((k) => k.kind === kind))];

// A small picture of the alarm screen.
function Preview({ look, buddy }) {
  const { c } = useTheme();
  const plain = look === 'plain';
  return (
    <LinearGradient colors={plain ? [c.canvas, c.canvas, c.canvas] : [c.heroStart, c.brand, c.brandInk]} style={{ height: 240, borderRadius: 20, overflow: 'hidden', alignItems: 'center', paddingTop: 16, paddingHorizontal: 10, paddingBottom: 12 }}>
      <Txt maxFontSizeMultiplier={1} style={{ fontFamily: FONT.display, fontSize: 32, lineHeight: 38, color: plain ? c.ink : c.logo }}>6:30</Txt>
      <View style={{ width: 96, height: 96, marginTop: 6, alignItems: 'center', justifyContent: 'center' }}>
        {plain ? null : <View style={{ position: 'absolute', width: 96, height: 96, borderRadius: 48, backgroundColor: c.logo }} />}
        {buddy ? <Image source={buddy.image} style={{ width: 82, height: 82 }} resizeMode="contain" /> : <Flo size={76} still />}
      </View>
      <View style={{ width: '100%', marginTop: 'auto', padding: 8, borderRadius: 12, backgroundColor: c.surface }}><Txt maxFontSizeMultiplier={1} style={{ fontFamily: FONT.display, fontSize: 12, lineHeight: 16 }}>Good morning</Txt></View>
      <Row style={{ gap: 6, marginTop: 8, width: '100%' }}>
        <View style={{ flex: 1, height: 18, borderRadius: 9, backgroundColor: plain ? c.surface : alpha(c.logo, 0.35) }} />
        <View style={{ flex: 1, height: 18, borderRadius: 9, backgroundColor: plain ? c.brand : c.surface }} />
      </Row>
    </LinearGradient>
  );
}

export default function AlarmBackground() {
  const { c } = useTheme();
  const { prefs } = usePrefs();
  const s = useAlarms()?.settings || DEFAULTS;
  const buddy = BUDDIES.find((b) => b.id === (s.mascot || prefs.profile.mascot));
  return (
    <Screen logo onRefresh={null} head={<BackHeader title="Alarm background" sub="Used on every alarm" />}>
      <Row style={{ gap: 14 }}>
        {LOOKS.map((x) => {
          const on = s.background === x.value;
          return (
            <Press key={x.value} role="radio" checked={on} label={x.label} onPress={() => changeAlarms({ background: x.value })} style={{ flex: 1 }} scale={0.985}>
              <Clay radius={28} style={{ padding: 10, paddingBottom: 14, gap: 10, borderWidth: 2.5, borderColor: on ? c.brand : 'transparent' }}>
                <Preview look={x.value} buddy={buddy} />
                <Row style={{ gap: 6, justifyContent: 'center' }}>
                  <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.brand : c.surface2 }}>{on ? <Icon name="check" size={14} c="onBrand" /> : null}</View>
                  <Txt v="card">{x.label}</Txt>
                </Row>
              </Clay>
            </Press>
          );
        })}
      </Row>
      <Card>
        <Txt v="head">Your alarms</Txt>
        <Txt v="caption" c="muted">Your mascot does something different in each one</Txt>
        <Lines>
          {ALL.map((k) => <ListRow key={k.kind} title={k.title} sub={k.doing} style={{ paddingHorizontal: 0 }} onPress={supported ? () => tryAlarm(k.kind, 1) : null} label={`See the alarm: ${k.title}`} right={supported ? <Txt v="label" c="brandInk">See it</Txt> : null} />)}
        </Lines>
      </Card>
    </Screen>
  );
}

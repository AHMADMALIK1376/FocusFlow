import React, { useCallback, useState } from 'react';
import { Image, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { changeAlarms, DEFAULTS, hearTone, stopTone, supported, TONES, tryAlarm, useAlarms } from '@/lib/alarms';
import { useAction } from '@/lib/data';
import { usePrefs } from '@/lib/prefs';
import { mix } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, Flo, Lines, ListRow, Row, Switch } from '@/ui/bits';
import { BUDDIES } from '@/ui/buddies';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen, { BackHeader } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

const HEAR_MS = 6000; // how long the phone plays a sample

export default function AlarmSound() {
  const t = useTheme();
  const toast = useToast();
  const { prefs } = usePrefs();
  const s = useAlarms()?.settings || DEFAULTS;
  const mascot = s.mascot || prefs.profile.mascot || 'flo';
  const [playing, setPlaying] = useState(null);
  useFocusEffect(useCallback(() => () => { stopTone(); setPlaying(null); }, []));
  React.useEffect(() => {
    if (!playing) return undefined;
    const timer = setTimeout(() => setPlaying(null), HEAR_MS);
    return () => clearTimeout(timer);
  }, [playing]);
  const pick = (tone) => {
    changeAlarms({ tone });
    if (playing === tone) { stopTone(); setPlaying(null); } else { hearTone(tone); setPlaying(tone); }
  };
  const ring = useAction(async () => { await stopTone(); setPlaying(null); await tryAlarm('class', 5); toast('Rings in 5 seconds. You can switch the screen off now.'); });
  const row = (key, title, sub) => <ListRow title={title} sub={sub} style={{ paddingHorizontal: 0 }} right={<Switch on={s[key]} onChange={(v) => changeAlarms({ [key]: v })} label={title} />} />;
  const on = mix(t.c.brand, t.c.surface, 0.13);

  return (
    <Screen logo onRefresh={null} head={<BackHeader title="Tone and mascot" sub="Pick what wakes you up" />}>
      <Card>
        <Txt v="head">Tone</Txt>
        <Txt v="caption" c="muted">Tap one to hear it and choose it</Txt>
        <View style={{ marginTop: 8, marginHorizontal: -6 }}>
          {TONES.map((x) => (
            <Press key={x.value} role="radio" checked={s.tone === x.value} onPress={() => pick(x.value)} label={`${x.label}. ${x.sub}`} scale={0.985}>
              <Row style={{ gap: 12, minHeight: 60, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 20, backgroundColor: s.tone === x.value ? on : 'transparent' }}>
                <Clay fill={s.tone === x.value ? 'brand' : 'surface2'} shadow="neuSm" radius={20} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icon name={playing === x.value ? 'pause' : 'play'} size={18} c={s.tone === x.value ? 'onBrand' : 'brandInk'} /></Clay>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt v="label" style={{ fontFamily: FONT.display, fontSize: 14.5 }}>{x.label}</Txt>
                  <Txt v="caption" c="muted">{x.sub}</Txt>
                </View>
                {s.tone === x.value ? <Icon name="check" size={18} c="brandInk" /> : null}
              </Row>
            </Press>
          ))}
        </View>
      </Card>
      <Card>
        <Txt v="head">Loudness</Txt>
        <Lines>
          {row('grow', 'Start quiet, get louder', 'Reaches full volume in 30 seconds')}
          {row('silent', 'Ring even on silent', 'Uses the alarm volume of your phone')}
        </Lines>
      </Card>
      <Card>
        <Txt v="head">Who wakes you up</Txt>
        <Txt v="caption" c="muted">Your pick appears on every alarm</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, marginHorizontal: -5, rowGap: 10 }}>
          {[{ id: 'flo', name: 'Flo' }, ...BUDDIES].map((b) => (
            <View key={b.id} style={{ width: '33.33%', paddingHorizontal: 5 }}>
              <Press onPress={() => changeAlarms({ mascot: b.id })} label={b.name} selected={mascot === b.id}>
                <View style={{ alignItems: 'center', gap: 4, paddingTop: 8, paddingBottom: 10, borderRadius: 20, borderWidth: 2.5, borderColor: mascot === b.id ? t.c.brand : 'transparent', backgroundColor: mascot === b.id ? on : t.c.surface2 }}>
                  <View style={{ height: 74, justifyContent: 'center' }}>{b.image ? <Image source={b.image} style={{ width: 74, height: 74 }} resizeMode="contain" /> : <Flo size={70} still original />}</View>
                  <Txt v="card" center style={{ fontSize: 12, lineHeight: 16 }}>{b.name}</Txt>
                </View>
              </Press>
            </View>
          ))}
        </View>
      </Card>
      {supported ? <Button icon="bell" onPress={() => ring.run()} busy={ring.busy}>Try the alarm</Button> : null}
    </Screen>
  );
}

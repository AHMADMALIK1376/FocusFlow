import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import AllowInSettings from '@/features/AllowInSettings';
import { beforeText, changeAlarms, deleteWake, hearTone, saveWake, stopTone, supported, TONES, tryAlarm, useAlarms, wakeDays } from '@/lib/alarms';
import { useAction } from '@/lib/data';
import { DAYS } from '@/lib/dates';
import { allowNotifications, syncReminders } from '@/lib/notifications';
import { usePrefs } from '@/lib/prefs';
import { Card, Lines, ListRow, Row, Switch } from '@/ui/bits';
import { BUDDIES } from '@/ui/buddies';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import { Field } from '@/ui/Field';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen, { BackHeader, goBack } from '@/ui/Screen';
import { ConfirmDelete, Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';
import { TimeWheels } from '@/ui/Wheel';

const NEW = { time: '07:00', days: DAYS.slice(0, 5), name: '', tone: null, on: true };

function WakeForm({ old, s }) {
  const toast = useToast();
  const { prefs } = usePrefs();
  const [v, setV] = useState(old || NEW);
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const set = (patch) => setV((x) => ({ ...x, ...patch }));
  const tone = TONES.find((x) => x.value === (v.tone || s.tone));
  const mascot = BUDDIES.find((b) => b.id === (s.mascot || prefs.profile.mascot));
  const save = useAction(async () => {
    await saveWake({ ...v, id: old?.id || String(Date.now()), name: v.name.trim(), on: true });
    if (!(await allowNotifications())) { setBlocked(true); return; }
    syncReminders(); // so the alarm can say what the day holds
    toast(`Alarm set, ${wakeDays(v.days).toLowerCase()}`);
    goBack('/alarms');
  });
  const remove = useAction(async () => { await deleteWake(old.id); setDeleting(false); toast('Alarm deleted'); goBack('/alarms'); });
  const closeTones = () => { stopTone(); setPicking(false); };

  return (
    <>
      <Card><Txt v="head" style={{ marginBottom: 6 }}>Time</Txt><TimeWheels value={v.time} onChange={(time) => set({ time })} /></Card>
      <Card>
        <Txt v="head">Repeat</Txt>
        <Txt v="caption" c="muted">{wakeDays(v.days)}</Txt>
        <Row style={{ gap: 5, marginTop: 12 }}>
          {DAYS.map((d) => {
            const on = v.days.includes(d);
            return (
              <Press key={d} label={d} selected={on} onPress={() => set({ days: DAYS.filter((x) => (x === d ? !on : v.days.includes(x))) })} style={{ flex: 1 }}>
                <Clay fill={on ? 'coral' : 'surface2'} shadow={on ? 'clayBrand' : 'neuInset'} radius={22} style={{ height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt v="card" c={on ? 'onBrand' : 'ink'} maxFontSizeMultiplier={1.2} style={{ fontSize: 14, lineHeight: 18 }}>{d[0]}</Txt>
                </Clay>
              </Press>
            );
          })}
        </Row>
      </Card>
      <Card><Field label="Name" placeholder="Good morning" value={v.name} onChangeText={(name) => set({ name })} maxLength={40} /></Card>
      <Card>
        <Txt v="head">Sound and look</Txt>
        <Lines>
          <ListRow title="Tone" sub={s.grow ? 'Gets louder slowly' : 'Loud from the start'} value={tone.label} chevron style={{ paddingHorizontal: 0 }} onPress={() => setPicking(true)} />
          <ListRow title="Mascot" sub="Beats the drums" value={mascot?.name || 'Flo'} chevron style={{ paddingHorizontal: 0 }} onPress={() => router.push('/alarms/sound')} />
          <ListRow title="Vibrate" sub="On every alarm" style={{ paddingHorizontal: 0 }} right={<Switch on={s.vibrate} onChange={(vibrate) => changeAlarms({ vibrate })} label="Vibrate" />} />
          <ListRow title="Snooze" sub="Rings again after this long" value={beforeText(s.snooze)} style={{ paddingHorizontal: 0 }} />
        </Lines>
      </Card>
      <View style={{ gap: 12 }}>
        {save.error ? <Txt v="label" c="focusInk">{save.error}</Txt> : null}
        {supported ? <Button onPress={() => save.run()} busy={save.busy}>Save alarm</Button> : <Txt>Alarms work in the Android app only.</Txt>}
        {supported ? <Button kind="neu" icon="bell" onPress={() => tryAlarm('wake', 1, v.tone)}>See how it rings</Button> : null}
        {old ? <Button kind="ghost" size="md" ink="danger" onPress={() => setDeleting(true)}>Delete alarm</Button> : null}
      </View>
      <Sheet open={picking} onClose={closeTones} title="Tone">
        <View style={{ marginHorizontal: -12 }}>
          {TONES.map((x) => <ListRow key={x.value} title={x.label} sub={x.sub} right={x.value === tone.value ? <Icon name="check" c="brandInk" /> : null} onPress={() => { set({ tone: x.value }); hearTone(x.value); }} />)}
        </View>
        <Button style={{ marginTop: 16 }} onPress={closeTones}>Done</Button>
      </Sheet>
      <ConfirmDelete open={deleting} onClose={() => setDeleting(false)} title="Delete this alarm?" text="It will not ring again." onConfirm={() => remove.run()} busy={remove.busy} error={remove.error} />
      <AllowInSettings open={blocked} onClose={() => { setBlocked(false); goBack('/alarms'); }} />
    </>
  );
}

export default function WakeAlarm() {
  const { id } = useLocalSearchParams();
  const s = useAlarms()?.settings;
  return (
    <Screen logo onRefresh={null} head={<BackHeader title="Wake-up alarm" sub="Set it like your phone alarm" onBack={() => goBack('/alarms')} />}>
      {s ? <WakeForm key={id || 'new'} old={s.wakes.find((w) => w.id === id)} s={s} /> : null}
    </Screen>
  );
}

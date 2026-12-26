import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { router } from 'expo-router';
import AllowInSettings from '@/features/AllowInSettings';
import { beforeText, changeAlarms, DEFAULTS, openPhoneSettings, planAlarms, setAlarms, supported, TONES, tryAlarm, useAlarms } from '@/lib/alarms';
import { useAction, useAll, useNow } from '@/lib/data';
import { clockOf, nearDay, ymd } from '@/lib/dates';
import { allowNotifications } from '@/lib/notifications';
import { usePrefs } from '@/lib/prefs';
import { CALENDAR } from '@/lib/study';
import { Card, Dot, Flo, Lines, ListRow, Row, Switch } from '@/ui/bits';
import { BUDDIES } from '@/ui/buddies';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import Folder, { FTxt } from '@/ui/Folder';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen, { BackHeader, Grid2 } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

const CHOICES = {
  beforeExam: { title: 'Ring before an exam', list: [30, 60, 120, 180, 1440], text: (m) => `${beforeText(m)} before` },
  beforeDeadline: { title: 'Ring before a deadline', list: [60, 180, 360, 720, 1440], text: (m) => `${beforeText(m)} before it is due` },
  snooze: { title: 'Snooze', list: [5, 10, 15], text: beforeText },
};
// What the phone has to allow, in the order it matters. `on`: the name in useAlarms().phone.
const ALLOW = [
  { on: 'notifications', title: 'Notifications', sub: 'An alarm cannot show without them' },
  { on: 'exact', title: 'Alarms and reminders', sub: 'So it rings at the exact minute' },
  { on: 'fullScreen', title: 'Full screen notifications', sub: 'So it covers the screen when the phone is locked' },
  { on: 'volume', title: 'Alarm volume', sub: 'It is at zero, so you would hear nothing' },
];

export default function Alarms() {
  const toast = useToast();
  const now = useNow();
  const { prefs } = usePrefs();
  const alarms = useAlarms();
  const [choosing, setChoosing] = useState(null); // a key of CHOICES
  const [blocked, setBlocked] = useState(false);
  const d = useAll({ subjects: '/subjects', exams: '/exams', assignments: '/assignments' }, CALENDAR);
  const s = alarms?.settings || DEFAULTS;
  const { subjects, exams, assignments, overrides, moves } = d;
  useEffect(() => { if (subjects && exams && assignments) setAlarms({ subjects, exams, assignments, calendar: { overrides, moves } }); }, [subjects, exams, assignments, overrides, moves]);

  const plan = planAlarms({ subjects, exams, assignments, calendar: d, settings: s, now });
  const next = plan.find((a) => !s.off.includes(a.id));
  const day = plan[0] && ymd(new Date(plan[0].at));
  const soon = plan.filter((a) => ymd(new Date(a.at)) === day);
  const colourOf = (a) => (a.kind === 'class' ? subjects.find((x) => x.schedule?.some((k) => a.id.startsWith(`class:${k.id}:`)))?.color : null);
  const missing = s.on && alarms?.phone ? ALLOW.filter((x) => !alarms.phone[x.on] && (x.on !== 'fullScreen' || s.full)) : [];

  const allow = async (what) => {
    if (what !== 'notifications') openPhoneSettings(what);
    else if (!(await allowNotifications())) setBlocked(true);
  };
  const power = useAction(async () => {
    await changeAlarms({ on: !s.on });
    if (!s.on && !(await allowNotifications())) setBlocked(true);
  });
  const ring = useAction(async () => { await tryAlarm(5); toast('Rings in 5 seconds. You can switch the screen off now.'); });
  const row = (key, title, sub, choice) => (
    <ListRow title={title} style={{ paddingHorizontal: 0 }} right={<Switch on={s[key]} onChange={(v) => changeAlarms({ [key]: v })} label={title} />}
      subNode={choice ? <Press onPress={() => setChoosing(choice)} label={`${title}: ${sub}. Change`} hitSlop={10} style={{ alignSelf: 'flex-start' }}><Txt v="caption" c="brandInk" style={{ textDecorationLine: 'underline' }}>{sub}</Txt></Press> : <Txt v="caption" c="muted">{sub}</Txt>} />
  );
  const mascot = BUDDIES.find((b) => b.id === (s.mascot || prefs.profile.mascot));
  const choice = CHOICES[choosing];

  return (
    <>
      <Screen logo data={d} loadingTiles={0} head={<BackHeader title="Alarms" sub="Ring like your phone alarm, before the things that matter" right={supported ? <Switch on={s.on} disabled={power.busy} onChange={() => power.run()} label="Alarms" /> : null} />}>
        {!supported ? <Card><Txt>Alarms work in the Android app only.</Txt></Card> : null}
        {supported && !s.on ? (
          <Card tone="blush" pad={20}>
            <View style={{ gap: 12 }}>
              <Txt v="card">Alarms are off</Txt>
              <Txt v="bodySm">Turn them on and your phone rings before every class, exam and deadline, also when it is locked and FocusFlow is closed.</Txt>
              <Button size="md" icon="bell" onPress={() => power.run()} busy={power.busy}>Turn on alarms</Button>
            </View>
          </Card>
        ) : null}
        {missing.length ? (
          <Card>
            <Txt v="head">Allow on your phone</Txt>
            <Txt v="caption" c="muted" style={{ marginTop: 2 }}>Your phone asks for these once. Tap one, switch it on, then come back.</Txt>
            <View style={{ marginTop: 6 }}>
              <Lines>{missing.map((x) => <ListRow key={x.on} icon="triangle-alert" iconFill="blush" title={x.title} sub={x.sub} chevron style={{ paddingHorizontal: 0 }} onPress={() => allow(x.on)} />)}</Lines>
            </View>
          </Card>
        ) : null}
        {s.on ? (
          <Folder tone="brand" icon="bell" label="Next alarm" badge={next ? nearDay(ymd(new Date(next.at)), now) : null} link="Hear it now" onPress={() => ring.run()}
            name={next ? `Next alarm, ${nearDay(ymd(new Date(next.at)), now)} ${clockOf(next.at)}, ${next.title}. Hear it now` : 'No alarm this week. Hear how it rings'}>
            <FTxt v="huge">{next ? clockOf(next.at) : 'None'}</FTxt>
            <FTxt style={{ fontSize: 13.5, lineHeight: 19 }}>{next ? [next.title, next.hours, next.place].filter(Boolean).join(', ') : 'Nothing to ring for in the coming week'}</FTxt>
          </Folder>
        ) : null}
        <Grid2>
          <Folder tone="sun" icon="play" label="Tone" link="Change" onPress={() => router.push('/alarms/sound')} name={`Tone: ${TONES.find((x) => x.value === s.tone).label}. Change`}>
            <FTxt v="mid">{TONES.find((x) => x.value === s.tone).label}</FTxt>
            <FTxt>{s.grow ? 'Gets louder slowly' : 'Loud from the start'}</FTxt>
          </Folder>
          <Folder tone="sage" icon="user" label="Mascot" link="Change" onPress={() => router.push('/alarms/sound')} name={`Mascot: ${mascot?.name || 'Flo'}. Change`}>
            <Row style={{ gap: 10 }}>
              {mascot ? <Image source={mascot.image} style={{ width: 48, height: 48 }} resizeMode="contain" /> : <Flo size={50} />}
              <View style={{ flex: 1, minWidth: 0 }}><FTxt v="mid">{mascot?.name || 'Flo'}</FTxt><FTxt>Plays the drum</FTxt></View>
            </Row>
          </Folder>
        </Grid2>
        <Card>
          <Txt v="head">Ring before</Txt>
          <Txt v="caption" c="muted">How long before each class</Txt>
          <Row style={{ gap: 8, marginTop: 12 }}>
            {[5, 10, 15, 30].map((m) => (
              <Press key={m} onPress={() => changeAlarms({ before: m })} label={`${m} minutes before`} selected={s.before === m} style={{ flex: 1 }}>
                <Clay fill={s.before === m ? 'coral' : 'surface2'} shadow={s.before === m ? 'clayBrand' : 'neuInset'} radius={18} style={{ minHeight: 46, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt v="card" c={s.before === m ? 'onBrand' : 'ink'} style={{ fontSize: 14, lineHeight: 18 }}>{`${m} min`}</Txt>
                </Clay>
              </Press>
            ))}
          </Row>
        </Card>
        <Card>
          <Txt v="head">What to ring for</Txt>
          <Lines>
            {row('classes', 'Every class', 'Before each class in your timetable')}
            {row('exams', 'Exams, quizzes and vivas', CHOICES.beforeExam.text(s.beforeExam), 'beforeExam')}
            {row('deadlines', 'Deadlines', CHOICES.beforeDeadline.text(s.beforeDeadline), 'beforeDeadline')}
          </Lines>
        </Card>
        {soon.length ? (
          <Card>
            <Row style={{ justifyContent: 'space-between', gap: 12 }}>
              <Txt v="head" style={{ flex: 1 }}>{nearDay(day, now)}</Txt>
              <Press onPress={() => router.navigate('/plan?view=week')} label="Open your timetable" hitSlop={14}><Txt v="card" c="brandInk" style={{ fontSize: 13, lineHeight: 20 }}>Timetable</Txt></Press>
            </Row>
            <Lines>
              {soon.map((a) => (
                <ListRow key={a.id} title={<Row style={{ gap: 8 }}><Dot color={colourOf(a)} /><Txt v="label" style={{ flex: 1 }}>{a.title}</Txt></Row>} style={{ paddingHorizontal: 0 }}
                  sub={[`Rings ${clockOf(a.at)}`, a.kind === 'class' ? a.hours : `${a.kind === 'exam' ? 'Starts ' : ''}${a.hours}`, a.place].filter(Boolean).join(' · ')}
                  right={<Switch on={!s.off.includes(a.id)} onChange={(v) => changeAlarms({ off: v ? s.off.filter((x) => x !== a.id) : [...s.off, a.id] })} label={`Ring for ${a.title}`} />} />
              ))}
            </Lines>
          </Card>
        ) : null}
        <Card>
          <Txt v="head">When it rings</Txt>
          <Lines>
            {row('full', 'Fill the whole screen', 'Also when the screen is off or locked')}
            {row('vibrate', 'Vibrate', 'Together with the tone')}
            <ListRow title="Snooze" sub="Rings again after this long" style={{ paddingHorizontal: 0 }} onPress={() => setChoosing('snooze')} right={<Txt v="label" c="brandInk">{beforeText(s.snooze)}</Txt>} label={`Snooze, ${beforeText(s.snooze)}. Change`} />
          </Lines>
        </Card>
        <Card>
          <Row style={{ gap: 12, alignItems: 'flex-start' }}>
            <Icon name="triangle-alert" size={18} c="brandInk" />
            <View style={{ flex: 1, gap: 6 }}>
              <Txt v="bodySm">The phone has to be switched on. After a restart, unlock it once so the alarms are set again.</Txt>
              <Txt v="bodySm">Xiaomi, Oppo, Vivo, Realme and some other phones close apps to save battery. If an alarm does not ring, open the app settings, let FocusFlow start by itself and set its battery use to unrestricted.</Txt>
              {supported ? <Press onPress={() => openPhoneSettings('app')} label="Open app settings" style={{ minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' }}><Txt v="label" c="brandInk" style={{ textDecorationLine: 'underline' }}>Open app settings</Txt></Press> : null}
            </View>
          </Row>
        </Card>
      </Screen>
      <Sheet open={choosing} onClose={() => setChoosing(null)} title={choice?.title}>
        <View style={{ marginHorizontal: -12 }}>
          {choice?.list.map((m) => <ListRow key={m} title={choice.text(m)} right={m === s[choosing] ? <Icon name="check" c="brandInk" /> : null} onPress={() => { setChoosing(null); changeAlarms({ [choosing]: m }); }} />)}
        </View>
      </Sheet>
      <AllowInSettings open={blocked} onClose={() => setBlocked(false)} />
    </>
  );
}

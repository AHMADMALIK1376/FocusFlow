import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { fmt12 } from '@web/features/schedule/todayClasses';
import AllowInSettings from '@/features/AllowInSettings';
import { beforeText, changeAlarms, DEFAULTS, GROUPS, nextWake, openPhoneSettings, planAlarms, planWakes, saveWake, setAlarms, supported, TONES, tryAlarm, useAlarms, wakeDays, whenText } from '@/lib/alarms';
import { useAction, useAll, useNow } from '@/lib/data';
import { clockOf, nearDay, ymd } from '@/lib/dates';
import { fromLms } from '@/lib/lmsAttendance';
import { watchLms } from '@/lib/lmsWatch';
import { allowNotifications } from '@/lib/notifications';
import { usePrefs } from '@/lib/prefs';
import { CALENDAR } from '@/lib/study';
import { alpha } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, Dot, Flo, Lines, ListRow, Row, Segments, Switch } from '@/ui/bits';
import { BUDDIES } from '@/ui/buddies';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import Folder, { FTxt } from '@/ui/Folder';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen, { BackHeader, Grid2 } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { LengthWheels, TimeWheels } from '@/ui/Wheel';
import Txt from '@/ui/Txt';

const SNOOZE = [5, 10, 15, 20, 30];
// What the phone has to allow, in the order it matters. `on`: the name in useAlarms().phone.
const ALLOW = [
  { on: 'notifications', title: 'Notifications', sub: 'An alarm cannot show without them' },
  { on: 'exact', title: 'Alarms and reminders', sub: 'So it rings at the exact minute' },
  { on: 'fullScreen', title: 'Full screen notifications', sub: 'So it covers the screen when the phone is locked' },
  { on: 'volume', title: 'Alarm volume', sub: 'It is at zero, so you would hear nothing' },
];

// When one kind of alarm rings: how long before or after, a time of day, or for LMS work as soon as it is found.
function TimeSheet({ kind: k, value, onClose }) {
  const [v, setV] = useState(value);
  const said = k.when === 'found' ? (v ? `Tells you every day at ${fmt12(v)}` : 'Rings when it is found') : k.when === 'clock' ? `Rings at ${fmt12(v)}` : v ? `Rings ${beforeText(v)} ${k.each}` : `Rings ${whenText(k, 0).toLowerCase()}`;
  return (
    <Sheet open onClose={onClose} title={k.title}>
      <View style={{ gap: 14 }}>
        <Txt v="caption" c="muted">{k.ask}</Txt>
        {k.when === 'found' ? (
          <>
            <Segments label={k.ask} value={v ? 'time' : 'found'} options={[{ value: 'found', label: 'When found' }, { value: 'time', label: 'Once a day' }]} onChange={(x) => setV(x === 'time' ? '18:00' : '')} />
            <Txt v="caption" c="muted">Your phone looks about every 15 minutes, and less often when it saves battery.{v ? '' : ' What it finds at night rings at 7:00 AM.'}</Txt>
          </>
        ) : null}
        {typeof v !== 'string' ? <LengthWheels value={v} onChange={setV} /> : v ? <TimeWheels value={v} onChange={setV} /> : null}
        <Txt v="label" center>{said}</Txt>
        <View style={{ gap: 12 }}>
          <Button onPress={() => { changeAlarms({ [k.at]: v }); onClose(); }}>Save</Button>
          <Button kind="neu" onPress={onClose}>Cancel</Button>
        </View>
      </View>
    </Sheet>
  );
}

export default function Alarms() {
  const t = useTheme();
  const now = useNow();
  const { prefs } = usePrefs();
  const alarms = useAlarms();
  const [timing, setTiming] = useState(null); // one of KINDS
  const [snoozing, setSnoozing] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const d = useAll({ subjects: '/subjects', exams: '/exams', assignments: '/assignments' }, { ...CALENDAR, routines: '/routines', attendance: '/subject-attendance/all', notify: '/notify/settings' });
  const s = alarms?.settings || DEFAULTS;
  const { subjects, exams, assignments, routines, attendance, overrides, moves } = d;
  const asks = d.notify?.attendancePrompts !== false;
  useEffect(() => { if (subjects && exams && assignments) setAlarms({ subjects, exams, assignments, routines, attendance, asks, calendar: { overrides, moves } }); }, [subjects, exams, assignments, routines, attendance, asks, overrides, moves]);

  const plan = planAlarms({ subjects, exams, assignments, routines, attendance, asks, calendar: d, settings: s, now });
  const wakes = planWakes(s.wakes, now);
  const next = [...wakes, ...(s.on ? plan.filter((a) => !s.off.includes(a.id)) : [])].sort((a, b) => a.at - b.at)[0];
  const day = plan[0] && ymd(new Date(plan[0].at));
  const soon = plan.filter((a) => ymd(new Date(a.at)) === day);
  const colourOf = (a) => subjects?.find((x) => x.schedule?.some((k) => a.id.startsWith(`class:${k.id}:`) || a.id.startsWith(`att:${k.id}:`)))?.color;
  const missing = (s.on || wakes.length) && alarms?.phone ? ALLOW.filter((x) => !alarms.phone[x.on] && (x.on !== 'fullScreen' || s.full)) : [];

  const allow = async (what) => {
    if (what !== 'notifications') openPhoneSettings(what);
    else if (!(await allowNotifications())) setBlocked(true);
  };
  const power = useAction(async () => {
    await changeAlarms({ on: !s.on });
    watchLms();
    if (!s.on && !(await allowNotifications())) setBlocked(true);
  });
  const flip = async (key, on) => { await changeAlarms({ [key]: on }); if (key === 'lms') watchLms(); };
  const row = (key, title, sub) => <ListRow key={key} title={title} sub={sub} style={{ paddingHorizontal: 0 }} right={<Switch on={s[key]} onChange={(v) => flip(key, v)} label={title} />} />;
  const kindRow = (k) => {
    if (k.key === 'attendance' && !asks) {
      const lms = fromLms(prefs);
      return <ListRow key={k.key} title={k.title} sub={lms ? 'Not needed: your attendance comes from your LMS' : 'Off, because this question is off in Reminders'} chevron style={{ paddingHorizontal: 0 }} onPress={() => router.push(lms ? '/settings/lms-attendance' : '/settings/reminders')} />;
    }
    const when = whenText(k, s[k.at]);
    return (
      <ListRow key={k.key} title={k.title} style={{ paddingHorizontal: 0 }} right={<Switch on={s[k.key]} onChange={(v) => flip(k.key, v)} label={k.title} />}
        subNode={(
          <Press onPress={() => setTiming(k)} label={`${k.title}: ${when}. Change the time`} hitSlop={6} style={{ alignSelf: 'flex-start', marginTop: 5 }}>
            <Clay fill="surface2" shadow="neuSm" radius={17} style={{ minHeight: 34, paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="clock" size={14} c="brandInk" /><Txt v="caption" style={{ flexShrink: 1, fontFamily: FONT.semi, fontSize: 12.5 }}>{when}</Txt><Icon name="chevron-down" size={14} c="brandInk" />
            </Clay>
          </Press>
        )} />
    );
  };
  const mascot = BUDDIES.find((b) => b.id === (s.mascot || prefs.profile.mascot));

  return (
    <>
      <Screen logo data={d} loadingTiles={0} head={<BackHeader title="Alarms" sub="Ring like your phone alarm, before the things that matter" right={supported ? <Switch on={s.on} disabled={power.busy} onChange={() => power.run()} label="Alarms" /> : null} />}>
        {!supported ? <Card><Txt>Alarms work in the Android app only.</Txt></Card> : null}
        {supported && !s.on ? (
          <Card tone="blush" pad={20}>
            <View style={{ gap: 12 }}>
              <Txt v="card">Alarms are off</Txt>
              <Txt v="bodySm">Turn them on and your phone rings before every class, exam and deadline, also when it is locked and FocusFlow is closed. Wake-up alarms work without this.</Txt>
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
        {supported && (s.on || next) ? (
          <Folder tone="brand" icon="bell" label="Next alarm" badge={next ? nearDay(ymd(new Date(next.at)), now) : null} link="See how it rings" onPress={() => tryAlarm(next?.kind || 'class', 1)}
            name={next ? `Next alarm, ${nearDay(ymd(new Date(next.at)), now)} ${clockOf(next.at)}, ${next.title}. See how it rings` : 'No alarm this week. See how it rings'}>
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
              <View style={{ flex: 1, minWidth: 0 }}><FTxt v="mid">{mascot?.name || 'Flo'}</FTxt><FTxt>On every alarm</FTxt></View>
            </Row>
          </Folder>
        </Grid2>
        <Card>
          <Row style={{ justifyContent: 'space-between', gap: 12 }}>
            <Txt v="head" style={{ flex: 1 }}>Wake-up alarms</Txt>
            <Press onPress={() => router.push('/alarms/wake')} label="Add a wake-up alarm" hitSlop={14}><Txt v="card" c="brandInk" style={{ fontSize: 14, lineHeight: 20 }}>Add</Txt></Press>
          </Row>
          {s.wakes.length ? (
            <Lines>
              {[...s.wakes].sort((a, b) => a.time.localeCompare(b.time)).map((w) => {
                const on = Boolean(nextWake(w, now)); // one that rings once is off after it rang
                return (
                  <ListRow key={w.id} title={<Txt v="card" style={{ fontSize: 20, lineHeight: 26 }}>{fmt12(w.time)}</Txt>} sub={[w.name, wakeDays(w.days)].filter(Boolean).join(' · ')} style={{ paddingHorizontal: 0 }}
                    label={`${fmt12(w.time)}, ${wakeDays(w.days)}. Change`} onPress={() => router.push(`/alarms/wake?id=${w.id}`)} right={<Switch on={on} onChange={(v) => saveWake({ ...w, on: v })} label={`${fmt12(w.time)} wake-up alarm`} />} />
                );
              })}
            </Lines>
          ) : <Txt v="caption" c="muted" style={{ marginTop: 4 }}>Set one like on your phone: the time, the days, a name and a tone</Txt>}
        </Card>
        <Folder icon="palette" label="Alarm background" row onPress={() => router.push('/alarms/background')} name={`Alarm background: ${s.background}. Change`}>
          <LinearGradient colors={s.background === 'plain' ? [t.c.canvas, t.c.canvas] : [t.c.heroStart, t.c.brandInk]} style={{ width: 40, height: 40, borderRadius: 14, borderWidth: 2, borderColor: alpha(t.c.border, 0.4) }} />
          <View style={{ flex: 1, minWidth: 0 }}><FTxt v="mid">{s.background === 'plain' ? 'Plain' : 'Your colour'}</FTxt><FTxt>Your colour or plain</FTxt></View>
          <Icon name="chevron-right" size={18} c="muted" />
        </Folder>
        {GROUPS.map((g) => (
          <Card key={g.title}>
            <Txt v="head">{g.title}</Txt>
            {g.sub ? <Txt v="caption" c="muted">{g.sub}</Txt> : null}
            <Lines>{g.kinds.map(kindRow)}</Lines>
          </Card>
        ))}
        {s.on && soon.length ? (
          <Card>
            <Row style={{ justifyContent: 'space-between', gap: 12 }}>
              <Txt v="head" style={{ flex: 1 }}>{nearDay(day, now)}</Txt>
              <Press onPress={() => router.navigate('/plan?view=week')} label="Open your timetable" hitSlop={14}><Txt v="card" c="brandInk" style={{ fontSize: 13, lineHeight: 20 }}>Timetable</Txt></Press>
            </Row>
            <Lines>
              {soon.map((a) => (
                <ListRow key={a.id} title={<Row style={{ gap: 8 }}><Dot color={colourOf(a)} /><Txt v="label" style={{ flex: 1 }}>{a.title}</Txt></Row>} style={{ paddingHorizontal: 0 }}
                  sub={[`Rings ${clockOf(a.at)}`, a.kind === 'exam' ? `Starts ${a.hours}` : a.hours, a.place].filter(Boolean).join(' · ')}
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
            <ListRow title="Snooze" sub="Rings again after this long" style={{ paddingHorizontal: 0 }} onPress={() => setSnoozing(true)} right={<Txt v="label" c="brandInk">{beforeText(s.snooze)}</Txt>} label={`Snooze, ${beforeText(s.snooze)}. Change`} />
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
      {timing ? <TimeSheet kind={timing} value={s[timing.at]} onClose={() => setTiming(null)} /> : null}
      <Sheet open={snoozing} onClose={() => setSnoozing(false)} title="Snooze">
        <View style={{ marginHorizontal: -12 }}>
          {SNOOZE.map((m) => <ListRow key={m} title={beforeText(m)} right={m === s.snooze ? <Icon name="check" c="brandInk" /> : null} onPress={() => { setSnoozing(false); changeAlarms({ snooze: m }); }} />)}
        </View>
      </Sheet>
      <AllowInSettings open={blocked} onClose={() => setBlocked(false)} />
    </>
  );
}

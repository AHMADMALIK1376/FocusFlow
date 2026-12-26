import React, { useState } from 'react';
import { View } from 'react-native';
import { fmt12 } from '@web/features/schedule/todayClasses';
import AllowInSettings from '@/features/AllowInSettings';
import { put } from '@/lib/api';
import { patchData, useAction, useData } from '@/lib/data';
import { nearDay, ymd } from '@/lib/dates';
import { sendTest, syncReminders, turnOff, turnOn } from '@/lib/notifications';
import { DEFAULTS } from '@/lib/reminders';
import { useSession } from '@/lib/session';
import { useReminders } from '@/lib/useReminders';
import { Card, IconTile, Lines, ListRow, Row, Switch } from '@/ui/bits';
import Button from '@/ui/Button';
import { Select, TimeField } from '@/ui/Field';
import Screen, { BackHeader, Section } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

const PATH = '/notify/settings';
const EARLY = [5, 10, 15, 30, 45, 60, 90, 120, 180];
const earlyText = (m) => (m === 0 ? 'When it starts' : m >= 120 && m % 60 === 0 ? `${m / 60} hours` : `${m} minutes`);

export default function Reminders() {
  const toast = useToast();
  const { user } = useSession();
  const phone = useReminders();
  const settings = useData(PATH);
  const s = { ...DEFAULTS, ...settings.data };
  const [blocked, setBlocked] = useState(false);

  // Shows the change at once and puts it back if the server did not get it.
  const save = async (patch) => {
    const before = settings.data;
    patchData(PATH, (x) => ({ ...x, ...patch }));
    try { await put(PATH, patch); syncReminders(); } catch (e) { patchData(PATH, () => before); toast(e.message, { tone: 'focus' }); }
  };
  const power = useAction(async () => {
    if (phone.on) await turnOff();
    else if (!(await turnOn())) setBlocked(true);
    await phone.check();
  });
  const test = useAction(async () => { await sendTest(); toast('Test sent. Look at the top of your phone.'); });
  const row = (key, title, sub) => (
    <ListRow title={title} titleLines={2} sub={sub} style={{ paddingHorizontal: 4 }} right={<Switch on={Boolean(s[key])} onChange={(v) => save({ [key]: v })} label={title} />} />
  );
  const set = phone.lastSet ? new Date(phone.lastSet) : null;
  const when = set ? `Set for the week ahead, ${nearDay(ymd(set)).toLowerCase()} ${fmt12(`${set.getHours()}:${String(set.getMinutes()).padStart(2, '0')}`)}` : 'Your classes are being set now';

  return (
    <>
      <Screen data={settings} loadingTiles={0} head={<View style={{ gap: 20 }}><TopBar plain /><BackHeader title="Reminders" /></View>}>
        <Card tone={phone.on ? 'sage' : 'blush'} pad={20}>
          <View style={{ gap: 12 }}>
            <Txt v="overline" style={{ textTransform: 'uppercase' }}>Is it working?</Txt>
            <Row style={{ gap: 12 }}>
              <IconTile name={phone.on ? 'circle-check' : 'bell'} fill="surface" c="ink" flat radius={12} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt v="card" style={{ fontSize: 18 }}>{phone.on ? 'Reminders are on' : 'Reminders are off'}</Txt>
                <Txt v="bodySm">{phone.on ? when : 'This phone will not remind you'}</Txt>
              </View>
            </Row>
            {phone.on ? <Button kind="neu" size="md" icon="bell" onPress={() => test.run()} busy={test.busy}>Send a test</Button>
              : <Button size="md" icon="bell" onPress={() => power.run()} busy={power.busy}>Turn on reminders</Button>}
          </View>
        </Card>
        <Section title="How to reach you" small>
          <Card>
            <Lines>
              <ListRow icon="bell" iconFill="canvas" title="Phone notifications" titleLines={2} style={{ paddingHorizontal: 4 }} right={<Switch on={phone.on} disabled={power.busy} onChange={() => power.run()} label="Phone notifications" />} />
              <ListRow icon="mail" iconFill="canvas" title="Email" sub={user?.email} style={{ paddingHorizontal: 4 }} right={<Switch on={Boolean(s.emailEnabled)} onChange={(emailEnabled) => save({ emailEnabled })} label="Email" />} />
            </Lines>
          </Card>
        </Section>
        <Section title="What to remind me about" small>
          <Card>
            <Lines>
              {row('digestEnabled', "Today's timetable every morning", fmt12(s.digestTime))}
              {row('classReminders', 'Before each class')}
              {row('deadlineReminders', 'Exams, quizzes and deadlines')}
            </Lines>
          </Card>
        </Section>
        <View style={{ gap: 16 }}>
          <Select label="How early" value={Number(s.leadMinutes)} options={[...new Set([...EARLY, Number(s.leadMinutes)])].sort((a, b) => a - b).map((m) => ({ value: m, label: earlyText(m) }))} onChange={(leadMinutes) => save({ leadMinutes })} />
          {s.digestEnabled ? <TimeField label="Morning timetable at" value={s.digestTime} onChange={(digestTime) => digestTime && save({ digestTime })} /> : null}
        </View>
        <Section title="Questions after" small>
          <Card>
            <Lines>
              {row('attendancePrompts', '"Did you attend?" after each class')}
              {row('submitPrompts', '"Did you submit?" before a deadline')}
              {row('quizFollowups', '"How did the quiz go?" after a quiz')}
            </Lines>
          </Card>
        </Section>
        <Txt v="caption" c="muted" center>Open FocusFlow at least once a week so your reminders stay up to date. Some phones show them a few minutes late to save battery.</Txt>
      </Screen>
      <AllowInSettings open={blocked} onClose={() => setBlocked(false)} />
    </>
  );
}

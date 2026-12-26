import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { useAlarms } from '@/lib/alarms';
import { useAction } from '@/lib/data';
import { openWeb, sendFeedback } from '@/lib/links';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { useReminders } from '@/lib/useReminders';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar, Card, Lines, ListRow } from '@/ui/bits';
import Folder, { FTxt } from '@/ui/Folder';
import Icon from '@/ui/Icon';
import Screen, { BackHeader } from '@/ui/Screen';
import { AskSheet } from '@/ui/Sheet';
import Txt from '@/ui/Txt';

const Item = (p) => <ListRow {...p} iconFill="canvas" chevron style={{ paddingHorizontal: 4 }} />;
const value = (text) => <Txt v="bodySm" c="muted" style={{ fontFamily: 'Poppins_600SemiBold' }}>{text}</Txt>;

export default function Settings() {
  const t = useTheme();
  const { user, signOut } = useSession();
  const out = useAction(signOut);
  const { prefs } = usePrefs();
  const reminders = useReminders();
  const alarms = useAlarms();
  const [leaving, setLeaving] = useState(false);
  const name = prefs.profile.displayName || user?.fullName || 'Your profile';
  const look = { light: 'Light', dark: 'Dark', system: 'System' }[t.look.mode];
  return (
    <>
      <Screen logo onRefresh={null} head={<BackHeader title="Settings" />}>
        <Folder tone="sage" row icon="user" label="Profile" onPress={() => router.push('/settings/profile')} name={`Profile, ${name}`}>
          <Avatar name={name} profile={prefs.profile} size={52} />
          <View style={{ flex: 1, minWidth: 0 }}><FTxt v="mid">{name}</FTxt><FTxt>{user?.email}</FTxt></View>
          <Icon name="chevron-right" size={18} c={t.folder.sage.ink} />
        </Folder>
        <Card>
          <Lines>
            <Item icon="bell" title="Reminders" right={reminders ? value(reminders.on ? 'On' : 'Off') : null} onPress={() => router.push('/settings/reminders')} />
            <Item icon="timer" title="Alarms" right={alarms ? value(alarms.settings.on ? 'On' : 'Off') : null} onPress={() => router.push('/alarms')} />
            <Item icon="image" title="Alarm background" right={alarms ? value(alarms.settings.background === 'plain' ? 'Plain' : 'Coral') : null} onPress={() => router.push('/alarms/background')} />
            <Item icon="palette" title="Appearance" right={value(look)} onPress={() => router.push('/settings/appearance')} />
            <Item icon="school" title="University LMS" sub="Bring in your classes and assignments" onPress={() => router.push('/settings/lms')} />
            <Item icon="languages" title="Language" right={value('English')} onPress={() => router.push('/settings/language')} />
          </Lines>
        </Card>
        <Card>
          <Lines>
            <Item icon="globe" title="FocusFlow on the web" onPress={() => openWeb()} />
            <Item icon="message-circle" title="Send feedback" onPress={() => sendFeedback()} />
            <Item icon="lock" title="Privacy and Terms" onPress={() => router.push('/privacy')} />
          </Lines>
        </Card>
        <Card>
          <Lines>
            <Item icon="log-out" title="Log out" onPress={() => setLeaving(true)} />
            <Item icon="trash-2" title="Delete account" tone="danger" onPress={() => router.push('/settings/delete')} />
          </Lines>
        </Card>
        <Txt v="caption" c="muted" center>{`FocusFlow version ${Constants.expoConfig?.version || ''}`}</Txt>
      </Screen>
      <AskSheet open={leaving} onClose={() => setLeaving(false)} title="Log out?" text="Your data stays safe in your account." stay="Stay logged in" leave="Log out" onLeave={out.run} busy={out.busy} error={out.error} />
    </>
  );
}

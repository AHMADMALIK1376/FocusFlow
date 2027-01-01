import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import BuddyPicker from '@/features/BuddyPicker';
import { TextLink } from '@/features/AuthFrame';
import { authPost } from '@/lib/api';
import { useAction } from '@/lib/data';
import { CODE_LENGTH } from '@/lib/forms';
import { pickAvatar } from '@/lib/photo';
import { activeWorkspace, PROGRAMS, renameWorkspace, SEMESTERS, setProfile, usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { useForm } from '@/lib/useForm';
import { Avatar, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import { Field, Select } from '@/ui/Field';
import FormScreen from '@/ui/FormScreen';
import Icon from '@/ui/Icon';
import Screen, { BackHeader, Grid2 } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

export default function Profile() {
  const prefs = usePrefs();
  if (prefs.loading || prefs.error) return <Screen data={prefs} loadingTiles={0} head={<BackHeader title="Profile" />} />;
  return <Form {...prefs} />;
}

const withCurrent = (list, x) => (!x || list.includes(x) ? list : [x, ...list]);

function Form({ prefs, update }) {
  const toast = useToast();
  const { user } = useSession();
  const { profile } = prefs;
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState(false);
  const form = useForm({
    name: profile.displayName || user?.fullName || '', university: profile.university || '', program: profile.program || '', semester: profile.semester || '',
    mascot: profile.mascot || null, avatarUrl: profile.avatarUrl || null,
  }, { fallback: '/settings' });
  const v = form.values;
  const save = useAction(async () => {
    if (!v.name.trim()) throw new Error('Type your name');
    const university = v.university.trim();
    await update((p) => {
      const next = setProfile({ displayName: v.name.trim(), university, program: v.program, semester: v.semester, mascot: v.mascot, avatarUrl: v.avatarUrl })(p);
      // The workspace was named after the university in set-up, so it follows unless it was renamed since.
      const space = activeWorkspace(p);
      return university && space.name === p.profile.university ? renameWorkspace(space.id, university)(next) : next;
    });
    toast('Profile saved');
    form.leave();
  });
  const code = useAction(async () => { await authPost('/forgot-password', { email: user.email }); setAsking(false); router.push({ pathname: '/reset', params: { email: user.email } }); });
  const photo = useAction(async () => { const avatarUrl = await pickAvatar(); if (avatarUrl) { form.set({ avatarUrl, mascot: null }); setPicking(false); } });

  return (
    <>
      <FormScreen over="Edit profile" title="Your profile" icon="user" tone="sage" form={form} save={save}>
        <Row style={{ gap: 14 }}>
          <Avatar name={v.name} profile={v} size={64} />
          <View style={{ flex: 1, gap: 4 }}><TextLink onPress={() => setPicking(true)}>Change picture</TextLink><TextLink onPress={() => setAsking(true)}>Change password</TextLink></View>
        </Row>
        <Field grow icon="user" label="Name" value={v.name} onChangeText={(name) => form.set({ name })} autoCapitalize="words" maxLength={80} />
        <Field icon="mail" label="Email" value={user?.email || ''} editable={false} right={<Icon name="lock" c="muted" />} />
        <Field icon="school" label="University" value={v.university} onChangeText={(university) => form.set({ university })} autoCapitalize="words" maxLength={60} />
        <Grid2>
        <Select label="Program" value={v.program} placeholder="Choose" options={withCurrent(PROGRAMS, v.program)} onChange={(program) => form.set({ program })} />
        <Select label="Semester" value={v.semester} placeholder="Choose" options={withCurrent(SEMESTERS, v.semester)} onChange={(semester) => form.set({ semester })} />
        </Grid2>
      </FormScreen>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Pick your study buddy">
        <View style={{ gap: 16 }}>
          <BuddyPicker names value={v.avatarUrl ? 'photo' : v.mascot} onChange={(mascot) => form.set({ mascot, avatarUrl: null })} />
          {photo.error ? <Txt v="bodySm" c="focusInk">That picture could not be used. Try another one.</Txt> : null}
          <Button kind="neu" icon="image" onPress={() => photo.run()} busy={photo.busy}>Use a photo instead</Button>
          <Button onPress={() => setPicking(false)}>Done</Button>
        </View>
      </Sheet>
      <Sheet open={asking} onClose={() => setAsking(false)} title="Change password">
        <View style={{ gap: 16 }}>
          <Txt>{`We will send a ${CODE_LENGTH}-digit code to ${user?.email}. Then you can choose a new password.`}</Txt>
          {code.error ? <Txt v="bodySm" c="focusInk">{code.error}</Txt> : null}
          <Button onPress={() => code.run()} busy={code.busy}>Send code</Button>
          <Button kind="ghost" size="md" onPress={() => setAsking(false)}>Not now</Button>
        </View>
      </Sheet>
    </>
  );
}

import React, { useState } from 'react';
import { View } from 'react-native';
import { post } from '@/lib/api';
import { useAction } from '@/lib/data';
import { useSession } from '@/lib/session';
import { Card, Lines, ListRow } from '@/ui/bits';
import Button from '@/ui/Button';
import { Field } from '@/ui/Field';
import Screen, { BackHeader, goBack } from '@/ui/Screen';
import TopBar from '@/ui/TopBar';
import Txt from '@/ui/Txt';

const GONE = [['graduation-cap', 'Your subjects'], ['award', 'Your grades'], ['calendar-days', 'Your attendance'], ['layers', 'Everything else']];

export default function DeleteAccount() {
  const { user, accountDeleted } = useSession();
  const [password, setPassword] = useState('');
  const { run, busy, error, setError } = useAction(async () => {
    if (!password) throw new Error('Type your password');
    await post('/auth/delete-account', { password });
    await accountDeleted();
  });
  return (
    <Screen onRefresh={null} head={<View style={{ gap: 20 }}><TopBar plain /><BackHeader title="Delete your account" /></View>}>
      <Txt style={{ paddingHorizontal: 4 }}>These will be deleted:</Txt>
      <Card tone="blush"><Lines>{GONE.map(([icon, title]) => <ListRow key={title} icon={icon} iconFill="surface" title={title} style={{ paddingHorizontal: 4 }} />)}</Lines></Card>
      <Txt style={{ paddingHorizontal: 4, fontFamily: 'Nunito_800ExtraBold' }}>This cannot be undone.</Txt>
      <Txt v="bodySm" c="muted" style={{ paddingHorizontal: 4 }}>{`${user?.email} is removed from the phone app and from the web.`}</Txt>
      <Field label="Type your password to confirm" placeholder="Your password" secure value={password} onChangeText={(v) => { setPassword(v); setError(null); }} autoCapitalize="none" autoComplete="current-password" error={error} />
      <View style={{ flex: 1 }} />
      <View style={{ gap: 12 }}>
        <Button kind="danger" icon="trash-2" onPress={run} busy={busy}>Delete my account</Button>
        <Button kind="ghost" size="md" onPress={() => goBack('/settings')} disabled={busy}>Keep my account</Button>
      </View>
    </Screen>
  );
}

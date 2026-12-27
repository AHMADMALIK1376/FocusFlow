import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import AuthFrame, { Problem, TextLink } from '@/features/AuthFrame';
import CodeBoxes, { useCooldown } from '@/features/CodeBoxes';
import { authPost } from '@/lib/api';
import { useAction } from '@/lib/data';
import { CODE_LENGTH, newPasswordProblem } from '@/lib/forms';
import { useSession } from '@/lib/session';
import Button from '@/ui/Button';
import { Field } from '@/ui/Field';
import { goBack } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';

export default function Reset() {
  const { email } = useLocalSearchParams();
  const toast = useToast();
  const { status } = useSession(); // signed in: opened from Profile, "Change password"
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const [left, restart] = useCooldown();
  const bad = newPasswordProblem(password);
  const save = useAction(async () => {
    setTried(true);
    if (bad || code.length < CODE_LENGTH) return;
    await authPost('/reset-password', { email, code, newPassword: password });
    if (status === 'in') { toast('Password changed'); goBack('/settings/profile'); return; }
    router.dismissTo({ pathname: '/login', params: { email, saved: 1 } });
  });
  const resend = useAction(async () => { await authPost('/forgot-password', { email }); restart(); toast('We sent a new code'); });
  return (
    <AuthFrame pose="key" title="Choose a new password" text={`Enter the code we sent to ${email}`} foot={(
      <>
        <Problem>{save.error || resend.error || (tried && code.length < CODE_LENGTH ? `Type all ${CODE_LENGTH} digits of the code` : '')}</Problem>
        <Button onPress={save.run} busy={save.busy}>Save new password</Button>
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <TextLink disabled={left > 0 || resend.busy} onPress={resend.run}>{left > 0 ? `Resend in ${left}s` : 'Resend code'}</TextLink>
        </View>
      </>
    )}>
      <CodeBoxes value={code} onChange={setCode} autoFocus />
      <Field label="New password" secure value={password} onChangeText={setPassword} placeholder="At least 8 characters" autoCapitalize="none" autoComplete="new-password" returnKeyType="go" onSubmitEditing={save.run} error={tried ? bad : ''} />
    </AuthFrame>
  );
}

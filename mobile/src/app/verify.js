import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import AuthFrame, { Problem, TextLink } from '@/features/AuthFrame';
import CodeBoxes, { useCooldown } from '@/features/CodeBoxes';
import { authPost } from '@/lib/api';
import { useAction } from '@/lib/data';
import { CODE_LENGTH } from '@/lib/forms';
import { useSession } from '@/lib/session';
import Button from '@/ui/Button';
import { goBack } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';

export default function Verify() {
  const { email, fresh } = useLocalSearchParams();
  const { signIn } = useSession();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [left, restart] = useCooldown();
  const check = useAction(async (value = code) => {
    const res = await authPost('/verify-email', { email, code: value });
    await signIn(res.user, { isNew: true });
  });
  const resend = useAction(async () => { await authPost('/resend-verification', { email }); restart(); toast('We sent a new code'); });

  // Coming here from Log in: the first code may be old, so a new one is sent.
  const asked = useRef(false);
  useEffect(() => { if (!fresh && !asked.current) { asked.current = true; resend.run(); } }, [fresh, resend]);

  return (
    <AuthFrame pose="envelope" title="Check your email" text={`We sent a ${CODE_LENGTH}-digit code to ${email}`} foot={(
      <>
        <Problem>{check.error || resend.error}</Problem>
        <Button onPress={() => check.run()} disabled={code.length < CODE_LENGTH} busy={check.busy}>Verify</Button>
        <View style={{ alignItems: 'center', gap: 16, paddingVertical: 8 }}>
          <TextLink disabled={left > 0 || resend.busy} onPress={resend.run}>{left > 0 ? `Resend in ${left}s` : 'Resend code'}</TextLink>
          <TextLink onPress={() => (fresh ? goBack('/signup') : router.replace('/signup'))}>Wrong email? Go back</TextLink>
        </View>
      </>
    )}>
      <CodeBoxes value={code} autoFocus onChange={(v) => { setCode(v); if (v.length === CODE_LENGTH) check.run(v); }} />
    </AuthFrame>
  );
}

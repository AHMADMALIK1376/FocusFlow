import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import AuthFrame, { Problem, TextLink } from '@/features/AuthFrame';
import { authPost } from '@/lib/api';
import { useAction } from '@/lib/data';
import { cleanEmail, emailProblem } from '@/lib/forms';
import { Row } from '@/ui/bits';
import Button from '@/ui/Button';
import { Field } from '@/ui/Field';
import Txt from '@/ui/Txt';

export default function Forgot() {
  const params = useLocalSearchParams();
  const [email, setEmail] = useState(params.email || '');
  const [tried, setTried] = useState(false);
  const bad = emailProblem(email);
  const { run, busy, error } = useAction(async () => {
    setTried(true);
    if (bad) return;
    await authPost('/forgot-password', { email: cleanEmail(email) });
    router.push({ pathname: '/reset', params: { email: cleanEmail(email) } });
  });
  return (
    <AuthFrame pose="thinking" tone="sun" title="Forgot your password?" text="Enter your email and we will send a code." foot={(
      <>
        <Problem>{error}</Problem>
        <Button onPress={run} busy={busy}>Send code</Button>
        <Row style={{ justifyContent: 'center', gap: 6, marginTop: 4 }}><Txt v="bodySm">Remembered it?</Txt><TextLink onPress={() => router.dismissTo('/login')}>Log in</TextLink></Row>
      </>
    )}>
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@university.edu" keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false}
        returnKeyType="go" onSubmitEditing={run} error={tried ? bad : ''} />
    </AuthFrame>
  );
}

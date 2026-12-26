import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import AuthFrame, { Problem, TextLink } from '@/features/AuthFrame';
import { authPost } from '@/lib/api';
import { useAction } from '@/lib/data';
import { cleanEmail, emailProblem } from '@/lib/forms';
import { useSession } from '@/lib/session';
import { Row } from '@/ui/bits';
import Button from '@/ui/Button';
import { Field } from '@/ui/Field';
import Txt from '@/ui/Txt';

export default function Login() {
  const params = useLocalSearchParams();
  const { signIn, notice } = useSession();
  const [email, setEmail] = useState(params.email || '');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const pass = useRef(null);
  const bad = { email: emailProblem(email), password: password ? '' : 'Type your password' };

  const { run, busy, error } = useAction(async () => {
    setTried(true);
    if (bad.email || bad.password) return;
    try {
      const res = await authPost('/login', { email: cleanEmail(email), password });
      await signIn(res.user);
    } catch (e) {
      if (!e.requiresVerification) throw e;
      router.push({ pathname: '/verify', params: { email: cleanEmail(email) } });
    }
  });

  return (
    <AuthFrame pose="key" title="Welcome back" foot={(
      <>
        <Problem>{error}</Problem>
        <Button onPress={run} busy={busy}>Log in</Button>
        <Row style={{ justifyContent: 'center', gap: 6, marginTop: 4 }}><Txt v="bodySm">New here?</Txt><TextLink onPress={() => router.replace('/signup')}>Sign up</TextLink></Row>
      </>
    )}>
      {params.saved ? <Txt v="label" c="successInk">Your new password is saved. Log in with it.</Txt> : notice ? <Txt v="label">{notice}</Txt> : null}
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@university.edu" keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false}
        returnKeyType="next" onSubmitEditing={() => pass.current?.focus()} error={tried ? bad.email : ''} />
      <View style={{ gap: 10 }}>
        <Field label="Password" inputRef={pass} secure value={password} onChangeText={setPassword} placeholder="Your password" autoCapitalize="none" autoComplete="current-password"
          returnKeyType="go" onSubmitEditing={run} error={tried ? bad.password : ''} />
        <TextLink style={{ alignSelf: 'flex-end' }} onPress={() => router.push({ pathname: '/forgot', params: { email: cleanEmail(email) } })}>Forgot password?</TextLink>
      </View>
    </AuthFrame>
  );
}

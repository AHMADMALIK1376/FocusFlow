import React, { useRef, useState } from 'react';
import { router } from 'expo-router';
import AuthFrame, { Problem, TextLink } from '@/features/AuthFrame';
import { authPost } from '@/lib/api';
import { useAction } from '@/lib/data';
import { cleanEmail, emailProblem, newPasswordProblem } from '@/lib/forms';
import { Row } from '@/ui/bits';
import Button from '@/ui/Button';
import { Field } from '@/ui/Field';
import Txt from '@/ui/Txt';

export default function SignUp() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  const pass = useRef(null);
  const bad = { email: emailProblem(email), password: newPasswordProblem(password) };

  const { run, busy, error } = useAction(async () => {
    setTried(true);
    if (bad.email || bad.password) return;
    const to = cleanEmail(email);
    // The server wants a name now; the first set-up asks for the real one straight after.
    await authPost('/register', { email: to, password, fullName: to.split('@')[0] });
    router.push({ pathname: '/verify', params: { email: to, fresh: 1 } });
  });

  return (
    <AuthFrame pose="happy" tone="sun" title="Create your account" foot={(
      <>
        <Problem>{error}</Problem>
        <Button onPress={run} busy={busy}>Create account</Button>
        <Row style={{ justifyContent: 'center', gap: 6, marginTop: 4 }}><Txt v="bodySm">Already have an account?</Txt><TextLink onPress={() => router.replace('/login')}>Log in</TextLink></Row>
      </>
    )}>
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@university.edu" keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false}
        returnKeyType="next" onSubmitEditing={() => pass.current?.focus()} error={tried ? bad.email : ''} />
      <Field label="Password" inputRef={pass} secure value={password} onChangeText={setPassword} placeholder="At least 8 characters" hint="At least 8 characters" autoCapitalize="none" autoComplete="new-password"
        returnKeyType="go" onSubmitEditing={run} error={tried ? bad.password : ''} />
      <Row style={{ flexWrap: 'wrap', paddingHorizontal: 4 }}>
        <Txt v="bodySm">By signing up you agree to our </Txt>
        <TextLink onPress={() => router.push('/privacy')}>Privacy Policy and Terms</TextLink>
      </Row>
    </AuthFrame>
  );
}

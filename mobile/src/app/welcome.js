import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, Flo, Logo, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import Screen from '@/ui/Screen';
import Txt from '@/ui/Txt';

export default function Welcome() {
  const t = useTheme();
  const { notice } = useSession();
  const ball = (style) => <View style={[{ position: 'absolute', borderRadius: 99 }, style]} />;
  return (
    <Screen contentStyle={{ paddingBottom: 48 }}>
      <Row style={{ justifyContent: 'center', marginTop: 32 }}><Logo withName /></Row>
      {notice ? <Card tone="blush"><Txt v="label" center accessibilityLiveRegion="polite">{notice}</Txt></Card> : null}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <View style={{ width: 260, height: 230, alignItems: 'center', justifyContent: 'center' }}>
          {ball({ width: 190, height: 190, backgroundColor: t.c.sageLight, opacity: 0.7 })}
          {ball({ width: 26, height: 26, backgroundColor: t.c.sunStart, left: 208, top: 18 })}
          {ball({ width: 16, height: 16, backgroundColor: t.c.brand, left: 26, top: 150 })}
          <Flo pose="hello" size={170} />
        </View>
        <Txt v="section" center style={{ fontSize: 26, lineHeight: 32 }} accessibilityRole="header">Know what's next, every day.</Txt>
        <Txt center style={{ paddingHorizontal: 8 }}>Your classes, deadlines, grades and attendance in one place.</Txt>
      </View>
      <View style={{ gap: 12 }}>
        <Button icon="mail" onPress={() => router.push('/signup')}>Sign up with email</Button>
        <Button kind="neu" onPress={() => router.push('/login')}>I already have an account</Button>
      </View>
    </Screen>
  );
}

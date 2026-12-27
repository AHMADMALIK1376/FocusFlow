import React from 'react';
import { router } from 'expo-router';
import { useSession } from '@/lib/session';
import Button from '@/ui/Button';
import Decor from '@/ui/Decor';
import Screen from '@/ui/Screen';
import { BigMessage } from '@/ui/Status';

export default function NotFound() {
  const { status } = useSession();
  return (
    <Screen decor={<Decor />}>
      <BigMessage pose="expired" chip="Data error" title="This link has expired" text={status === 'in' ? 'It points to something that is not here any more.' : 'Ask for a new link, or sign in to carry on.'}>
        {status === 'in' ? null : <Button onPress={() => router.replace('/login')}>Sign in</Button>}
        <Button kind={status === 'in' ? 'primary' : 'neu'} onPress={() => router.replace('/')}>Go to Today</Button>
      </BigMessage>
    </Screen>
  );
}

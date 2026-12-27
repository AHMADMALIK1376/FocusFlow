import React from 'react';
import Button from '@/ui/Button';
import Decor from '@/ui/Decor';
import Screen from '@/ui/Screen';
import { BigMessage } from '@/ui/Status';
import { sendFeedback } from '@/lib/links';

// Shown instead of a blank app when a screen breaks.
export default function Crash({ error, retry }) {
  const report = () => sendFeedback('FocusFlow stopped', `What I was doing:\n\n\nError: ${error?.message || 'unknown'}`);
  return (
    <Screen decor={<Decor />}>
      <BigMessage pose="crash" chip="Crash error" title="FocusFlow has stopped" text="Your buddy tripped over something. Your saved data is safe. Restart to carry on.">
        <Button onPress={retry}>Restart FocusFlow</Button>
        <Button kind="neu" onPress={report}>Send a report</Button>
      </BigMessage>
    </Screen>
  );
}

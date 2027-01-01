import React from 'react';
import { Linking, View } from 'react-native';
import { Sheet } from '@/ui/Sheet';
import Button from '@/ui/Button';
import Txt from '@/ui/Txt';

// Android asks at most twice. After that only the phone's own settings can allow notifications.
export default function AllowInSettings({ open, onClose }) {
  return (
    <Sheet open={open} onClose={onClose} title="Notifications are off">
      <View style={{ gap: 16 }}>
        <Txt>{"Your phone is not letting FocusFlow show notifications. Turn them on in the phone's settings, then come back here."}</Txt>
        <View style={{ gap: 12 }}>
          <Button onPress={() => { onClose(); Linking.openSettings().catch(() => {}); }}>Open Settings</Button>
          <Button kind="neu" onPress={onClose}>Not now</Button>
        </View>
      </View>
    </Sheet>
  );
}

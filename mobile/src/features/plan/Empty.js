import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { EmptyState } from '@/ui/bits';
import Button from '@/ui/Button';

export default function Empty({ pose, title, text, scan, kind, add, href }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: 4, paddingBottom: 72 }}>
      <EmptyState pose={pose} title={title} text={text} />
      <View style={{ gap: 12 }}>
        <Button icon="scan-line" onPress={() => router.push(`/scan?kind=${kind}`)}>{scan}</Button>
        {add ? <Button kind="neu" icon="plus" onPress={() => router.push(href)}>{add}</Button> : null}
      </View>
    </View>
  );
}

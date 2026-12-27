import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import Workspaces from '@/features/Workspaces';
import { activeWorkspace, usePrefs } from '@/lib/prefs';
import BuddyFolder from '@/ui/BuddyFolder';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import { useRaised } from '@/ui/Screen';
import Txt from '@/ui/Txt';

export default function Greeting({ hello, name, sub }) {
  const { prefs } = usePrefs();
  const [spaces, setSpaces] = useState(false);
  const raised = useRaised();
  const workspace = activeWorkspace(prefs).name;
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Press onPress={() => setSpaces(true)} label={`Workspace: ${workspace}. Switch workspace`} hitSlop={8} style={{ minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Txt v="head" c="brandInk" style={{ fontSize: 12, lineHeight: 16, letterSpacing: 0.4, flexShrink: 1 }}>{workspace}</Txt>
            <Icon name="chevron-down" size={14} c="brandInk" />
          </View>
        </Press>
        <View accessible accessibilityRole="header" accessibilityLabel={name ? `${hello}, ${name}` : hello}>
          <Txt v="screen" style={[{ fontSize: 26, lineHeight: 31 }, raised]}>{name ? `${hello},` : hello}</Txt>
          {name ? <Txt v="screen" c="brand" style={[{ fontSize: 26, lineHeight: 31 }, raised]}>{`${name}.`}</Txt> : null}
        </View>
        <Txt v="bodySm" c="muted" style={{ marginTop: 4 }}>{sub}</Txt>
      </View>
      <BuddyFolder profile={prefs.profile} onPress={() => router.push('/settings/profile')} />
      <Workspaces open={spaces} onClose={() => setSpaces(false)} />
    </View>
  );
}

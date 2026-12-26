import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import Workspaces from '@/features/Workspaces';
import { activeWorkspace, usePrefs } from '@/lib/prefs';
import { mix } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Flo } from '@/ui/bits';
import { BUDDIES } from '@/ui/buddies';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import { useRaised } from '@/ui/Screen';
import Txt from '@/ui/Txt';

// The student's buddy (or photo) looking out of a small folder. Opens the profile, where it is changed.
function BuddyFolder({ profile }) {
  const t = useTheme();
  const photo = profile.avatarUrl;
  const buddy = BUDDIES.find((b) => b.id === profile.mascot);
  const name = photo ? 'Your photo' : buddy?.name || 'Flo';
  const badge = profile.segment && profile.segment !== 'Unknown' ? profile.segment : 'Student';
  return (
    <Press onPress={() => router.push('/settings/profile')} label={`Your profile: ${name}. Change`} style={{ width: 100 }}>
      <Svg width={58} height={9} viewBox="0 0 112 16" preserveAspectRatio="none"><Path d="M0 16V12Q0 0 12 0H84Q90 0 93.5 4.5L99 12Q102 16 108 16Z" fill={t.folder.sun.front} /></Svg>
      <View style={{ height: 76, borderTopRightRadius: 12, backgroundColor: t.folder.sun.front, paddingHorizontal: 7, paddingTop: 6 }}>
        <View style={{ flex: 1, borderRadius: 8, backgroundColor: t.c.highlight, alignItems: 'center' }}>
          {photo ? <Image source={{ uri: photo }} style={{ width: 62, height: 62, borderRadius: 31, marginTop: 4 }} /> : buddy ? <Image source={buddy.image} style={{ width: 78, height: 78, marginTop: -6 }} resizeMode="contain" /> : <Flo pose="hello" size={70} still />}
        </View>
      </View>
      <View style={{ marginTop: -14, borderRadius: 12, paddingVertical: 7, paddingHorizontal: 6, gap: 3, alignItems: 'center', backgroundColor: mix(t.c.sage, t.c.surface, 0.45), boxShadow: t.shadow.neuSm.split(', inset')[0] }}>
        <View style={{ borderRadius: 99, paddingHorizontal: 9, paddingVertical: 1, backgroundColor: t.c.surface }}><Txt v="micro" c="brandInk" center maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.display }}>{badge}</Txt></View>
        <Txt v="micro" center maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.bold }}>{name}</Txt>
      </View>
    </Press>
  );
}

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
      <BuddyFolder profile={prefs.profile} />
      <Workspaces open={spaces} onClose={() => setSpaces(false)} />
    </View>
  );
}

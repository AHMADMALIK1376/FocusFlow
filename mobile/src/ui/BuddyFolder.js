import React from 'react';
import { Image, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { mix } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Flo } from './bits';
import { BUDDIES } from './buddies';
import Press from './Press';
import Txt from './Txt';

// The student's buddy (or photo) looking out of a small folder. back: the colour of the folder.
export default function BuddyFolder({ profile, onPress, back }) {
  const t = useTheme();
  const paper = back || t.folder.sun.front;
  const photo = profile.avatarUrl;
  const buddy = BUDDIES.find((b) => b.id === profile.mascot);
  const name = photo ? 'Your photo' : buddy?.name || 'Flo';
  const badge = profile.segment && profile.segment !== 'Unknown' ? profile.segment : 'Student';
  return (
    <Press onPress={onPress} label={`Your profile: ${name}. Change`} style={{ width: 100 }}>
      <Svg width={58} height={9} viewBox="0 0 112 16" preserveAspectRatio="none"><Path d="M0 16V12Q0 0 12 0H84Q90 0 93.5 4.5L99 12Q102 16 108 16Z" fill={paper} /></Svg>
      <View style={{ height: 76, borderTopRightRadius: 12, backgroundColor: paper, paddingHorizontal: 7, paddingTop: 6 }}>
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

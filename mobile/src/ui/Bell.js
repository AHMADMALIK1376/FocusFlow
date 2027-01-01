// The bell at the top right of the main screens: how many notifications are unread, and the way to their page.
import React from 'react';
import { View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { badgeText, bellLabel, unreadCount } from '@web/features/notifications/inboxLogic';
import { useData } from '@/lib/data';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import Clay from './Clay';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

export default function Bell() {
  const t = useTheme();
  const here = usePathname() === '/notifications';
  const n = unreadCount(useData('/notify/inbox').data?.items || []);
  if (here) return null;
  return (
    <Press onPress={() => router.push('/notifications')} label={bellLabel(n)} scale={0.93} hitSlop={4}>
      <Clay shadow="neuSm" radius={99} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="bell" size={21} /></Clay>
      {n ? (
        <View style={{ position: 'absolute', top: -5, right: -5, minWidth: 20, paddingHorizontal: 5, borderRadius: 99, backgroundColor: t.c.sun }}>
          <Txt v="micro" c="onSun" center maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.bold, fontSize: 11.5, lineHeight: 20 }}>{badgeText(n)}</Txt>
        </View>
      ) : null}
    </Press>
  );
}

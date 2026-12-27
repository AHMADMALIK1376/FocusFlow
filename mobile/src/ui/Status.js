// What a screen shows while it waits, when it fails and with no internet.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { nearDay, ymd } from '@/lib/dates';
import { alpha } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import Button from './Button';
import { Card, Flo, Row, Skeleton } from './bits';
import Icon from './Icon';
import Txt from './Txt';

const ERRORS = {
  offline: { pose: 'offline', chip: 'Network error', title: 'You are offline' },
  timeout: { pose: 'slow', chip: 'Network error', title: 'Request timed out' },
  server: { pose: 'server', chip: 'Network error', title: 'Unable to connect to server' },
};

export function BigMessage({ pose, chip, title, text, children }) {
  const t = useTheme();
  return (
    <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingVertical: 24 }}>
      <Flo pose={pose} size={200} />
      {chip ? <View style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 99, backgroundColor: alpha(t.c.ink, 0.08) }}><Txt v="overline">{chip}</Txt></View> : null}
      <Txt v="section" center style={{ fontSize: 26, lineHeight: 32 }} accessibilityRole="header">{title}</Txt>
      {text ? <Txt center style={{ paddingHorizontal: 8 }}>{text}</Txt> : null}
      <View style={{ alignSelf: 'stretch', gap: 12 }}>{children}</View>
    </View>
  );
}

export function LoadError({ error, onRetry, busy }) {
  const e = ERRORS[error?.kind] || { pose: 'sorry', title: 'That did not work' };
  return (
    <BigMessage {...e} text={error?.kind === 'request' ? 'We could not load this page. Your data is safe.' : error?.message}>
      <Button onPress={onRetry} busy={busy}>Try again</Button>
      <Button kind="neu" onPress={() => router.navigate('/')}>Go to Today</Button>
    </BigMessage>
  );
}

// Grey shapes in place of the content. After five seconds it says why it is slow.
export function Loading({ tiles = 4, rows = 3 }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const x = setTimeout(() => setSlow(true), 5000); return () => clearTimeout(x); }, []);
  return (
    <View style={{ gap: 20 }} accessibilityLabel="Loading" accessibilityLiveRegion="polite">
      {slow ? (
        <Row style={{ gap: 12 }}>
          <Flo pose="sleepy" size={56} />
          <Txt v="label" style={{ flex: 1 }}>Waking things up. The first open of the day can take up to a minute.</Txt>
        </Row>
      ) : null}
      <Skeleton width="62%" height={28} />
      <Skeleton height={150} radius={28} />
      {tiles ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {Array.from({ length: tiles }, (_, i) => <View key={i} style={{ flexBasis: '47%', flexGrow: 1 }}><Skeleton height={120} radius={28} /></View>)}
        </View>
      ) : null}
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} height={72} radius={28} />)}
    </View>
  );
}

// Shown above saved data when the server could not be reached.
export function StaleBanner({ error, savedAt, onRetry }) {
  if (!error || error.kind === 'signedOut') return null;
  const at = savedAt && Number.isFinite(savedAt) ? new Date(savedAt) : null;
  const when = at ? ` Saved ${nearDay(ymd(at)).toLowerCase()}, ${fmt12(`${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`)}.` : '';
  return (
    <Card tone="blush" pad={12} onPress={onRetry} label="Try again">
      <Row style={{ gap: 12 }}>
        <Icon name="wifi-off" />
        <View style={{ flex: 1 }}>
          <Txt v="label">{error.kind === 'offline' ? "You're offline. Showing your last saved data." : 'Our server is not answering. Showing your last saved data.'}</Txt>
          <Txt v="caption">{`${when.trim()} Tap to try again.`.trim()}</Txt>
        </View>
      </Row>
    </Card>
  );
}

// A part of a screen that arrives after the rest (`later` in useAll): grey until then, and it says so if it failed.
export function Part({ of, height = 120, children }) {
  if (of.loading) return <Skeleton height={height} radius={28} />;
  if (!of.error) return children;
  return (
    <Card pad={12} onPress={of.reload} label="This part did not load. Try again">
      <Txt v="label" center>This part did not load</Txt>
      <Txt v="caption" c="muted" center>Tap to try again</Txt>
    </Card>
  );
}

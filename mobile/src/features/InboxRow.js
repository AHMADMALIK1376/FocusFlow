// One notification: the row opens its page, the dot switches read and unread, and a question has its answers below.
import React from 'react';
import { View } from 'react-native';
import { detail, whenText } from '@web/features/notifications/inboxLogic';
import { useAction } from '@/lib/data';
import { mix } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { IconTile, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import Press from '@/ui/Press';
import Txt from '@/ui/Txt';

// Icon and colour per kind.
const KINDS = {
  class: ['graduation-cap', 'info'], attendance: ['circle-check', 'success'], lms: ['file-text', 'violet'],
  digest: ['sun', 'warn'], checkin: ['moon', 'info'], submit: ['upload', 'brand'], routine: ['clock', 'success'],
  quiz: ['award', 'warn'], exam: ['calendar-clock', 'focus'],
};

export default function InboxRow({ n, now, onOpen, onRead, onAnswer }) {
  const t = useTheme();
  const [icon, colour] = KINDS[n.kind] || ['bell', 'brand'];
  const { run, busy } = useAction((a) => onAnswer(n, a));
  const text = detail(n);
  return (
    <View style={{ borderRadius: 18, paddingVertical: 3, backgroundColor: n.read ? 'transparent' : mix(t.c.brand, t.c.surface, 0.09) }}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Press onPress={() => onOpen(n)} label={`${n.read ? '' : 'Unread. '}${n.title}. ${text ? `${text}. ` : ''}${whenText(n.createdAt, now)}`} scale={0.985} style={{ flex: 1, minWidth: 0 }}>
          <Row style={{ alignItems: 'flex-start', gap: 11, paddingVertical: 10, paddingLeft: 9 }}>
            <IconTile name={icon} size={38} radius={13} glyph={19} flat fill={n.read ? 'surface2' : mix(t.c[colour], t.c.surface, 0.2)} c={n.read ? 'muted' : `${colour}Ink`} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Txt v="label" style={{ fontFamily: n.read ? FONT.body : FONT.bold, fontSize: 14.5, lineHeight: 20 }}>{n.title}</Txt>
              {text ? <Txt v="caption" c="muted" numberOfLines={5} style={{ fontSize: 12.5, lineHeight: 18 }}>{text}</Txt> : null}
              <Txt v="caption" c="muted" style={{ fontSize: 11.5, lineHeight: 17 }}>{whenText(n.createdAt, now)}</Txt>
            </View>
          </Row>
        </Press>
        <Press onPress={() => onRead(n)} label={`${n.read ? 'Mark as unread' : 'Mark as read'}: ${n.title}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <View style={[{ width: 11, height: 11, borderRadius: 99 }, n.read ? { borderWidth: 1.5, borderColor: t.c.border } : { backgroundColor: t.c.brand }]} />
        </Press>
      </Row>
      {n.answers.length ? (
        <Row style={{ flexWrap: 'wrap', gap: 6, paddingHorizontal: 9, paddingBottom: 11 }}>
          {n.answers.map((a, i) => <Button key={a.action} kind={i ? 'neu' : 'soft'} size="win" tight disabled={busy} onPress={() => run(a)} style={{ flexGrow: 1 }}>{a.title}</Button>)}
        </Row>
      ) : null}
    </View>
  );
}

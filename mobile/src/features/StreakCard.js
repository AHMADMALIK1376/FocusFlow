import React from 'react';
import { View } from 'react-native';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { streakLine, weekDots } from '@/lib/study';
import { Badge, Card, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import Txt from '@/ui/Txt';

export const daysText = (n) => `${n} day${n === 1 ? '' : 's'}`;

export default function StreakCard({ streak, now, onPress, onStart }) {
  const t = useTheme();
  const dots = weekDots(streak.days, now);
  return (
    <Card onPress={onPress} label={`Study streak, ${daysText(streak.current)}`}>
      <View style={{ gap: 14 }}>
        <Row style={{ justifyContent: 'space-between', gap: 12 }}>
          <Txt v="head" style={{ flex: 1 }}>Study streak</Txt>
          <Badge tone="sun" icon="flame">{daysText(streak.current)}</Badge>
        </Row>
        <Row style={{ justifyContent: 'space-between' }} accessible accessibilityLabel={`Studied this week: ${dots.filter((d) => d.done).map((d) => d.name).join(', ') || 'not yet'}`}>
          {dots.map((d) => (
            <View key={d.key} style={{ borderRadius: 99, borderWidth: 2, borderColor: d.isToday ? t.c.sageDeep : 'transparent' }}>
              <Clay fill={d.done ? 'habit' : 'surface2'} shadow={d.done ? 'neuSm' : 'neuInset'} radius={99} style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}>
                <Txt v="label" c={d.done ? 'onSage' : d.isToday ? 'ink' : 'muted'} style={{ fontFamily: d.done ? FONT.heavy : FONT.bold }} maxFontSizeMultiplier={1.1}>{d.letter}</Txt>
              </Clay>
            </View>
          ))}
        </Row>
        <Row style={{ justifyContent: 'space-between', gap: 12 }}>
          <Txt v="bodySm" style={{ flex: 1 }}>{streakLine(streak)}</Txt>
          <Txt v="caption" c="muted">{`Best ${streak.best}`}</Txt>
        </Row>
        <Button kind="soft" size="md" icon="timer" onPress={onStart}>Start focus timer</Button>
      </View>
    </Card>
  );
}

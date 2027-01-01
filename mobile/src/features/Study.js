import React, { useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { roundText } from '@/lib/cards';
import { post } from '@/lib/api';
import { useAction } from '@/lib/data';
import { useTheme } from '@/theme/ThemeProvider';
import { alpha } from '@/theme/colour';
import { Flo } from '@/ui/bits';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import Press from '@/ui/Press';
import Screen, { BackHeader, Grid2 } from '@/ui/Screen';
import Txt from '@/ui/Txt';

// One round of flashcards: read the front, tap to turn it, then say if you knew it.
export default function Study({ title, cards, onClose }) {
  const t = useTheme();
  const [at, setAt] = useState(0);
  const [turned, setTurned] = useState(false);
  const [right, setRight] = useState(0);
  const [turn] = useState(() => new Animated.Value(1)); // the card's width while it turns
  const card = cards[at];

  const flip = () => Animated.timing(turn, { toValue: 0, duration: 130, useNativeDriver: true }).start(() => {
    setTurned((x) => !x);
    Animated.timing(turn, { toValue: 1, duration: 130, useNativeDriver: true }).start();
  });
  const answer = useAction(async (correct) => {
    await post(`/flashcards/cards/${card.id}/review`, { correct });
    if (correct) setRight((n) => n + 1);
    setTurned(false);
    setAt((n) => n + 1);
  });

  if (!card) {
    return (
      <Screen onRefresh={null} head={<BackHeader title={title} icon="x" onBack={onClose} />} dock={<Button onPress={onClose}>Done</Button>}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Flo pose="happy" size={150} />
          <Txt v="screen" center accessibilityRole="header">Round finished</Txt>
          <Txt center>{roundText(right, cards.length)}</Txt>
        </View>
      </Screen>
    );
  }
  return (
    <Screen onRefresh={null} head={<BackHeader title={title} icon="x" onBack={onClose} />}
      dock={(
        <>
          {answer.error ? <Txt v="label" c="focusInk" accessibilityLiveRegion="polite">{answer.error}</Txt> : null}
          {turned ? (
            <Grid2>
              <Button kind="neu" icon="x" tight onPress={() => answer.run(false)} disabled={answer.busy}>Missed it</Button>
              <Button kind="soft" icon="check" tight onPress={() => answer.run(true)} disabled={answer.busy}>Got it</Button>
            </Grid2>
          ) : <Button onPress={flip}>Show answer</Button>}
        </>
      )}>
      <View style={{ gap: 8 }}>
        <Txt v="label" c="muted">{`Card ${at + 1} of ${cards.length}`}</Txt>
        <View style={{ height: 8, borderRadius: 9, backgroundColor: alpha(t.c.ink, 0.1) }}><View style={{ height: 8, borderRadius: 9, width: `${(at / cards.length) * 100}%`, backgroundColor: t.c.sageDeep }} /></View>
      </View>
      <Animated.View style={{ flex: 1, minHeight: 280, transform: [{ scaleX: turn }] }}>
        <Press onPress={flip} label={turned ? `Answer: ${card.back}` : `Question: ${card.front}. Tap to turn`} scale={0.99} style={{ flex: 1 }}>
          <Clay fill={turned ? 'sage' : 'surface'} style={{ flex: 1, padding: 24 }}>
            <Txt v="overline" c={turned ? 'ink' : 'muted'} style={{ textTransform: 'uppercase' }}>{turned ? 'Answer' : 'Question'}</Txt>
            <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 16 }}>
              <Txt v="section" center style={(turned ? card.back : card.front).length > 120 ? { fontSize: 17, lineHeight: 25 } : null}>{turned ? card.back : card.front}</Txt>
            </ScrollView>
          </Clay>
        </Press>
      </Animated.View>
    </Screen>
  );
}

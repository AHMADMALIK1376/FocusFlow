import React, { useMemo, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';
import { Row } from './bits';
import Clay from './Clay';
import Icon from './Icon';
import Txt from './Txt';

const FAR = 96; // how far to the right before letting go does it

// Swipe a card to the right to move it on. Only a shortcut: the same thing always has a button too.
export default function Swipe({ label, onSwipe, disabled, children }) {
  const [x] = useState(() => new Animated.Value(0));
  const pan = useMemo(() => {
    const back = () => Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    return PanResponder.create({
      // Only a clearly sideways move to the right, so scrolling down still works.
      onMoveShouldSetPanResponder: (_, g) => !disabled && g.dx > 14 && g.dx > Math.abs(g.dy) * 2,
      onPanResponderMove: (_, g) => x.setValue(Math.max(0, Math.min(g.dx, 180))),
      onPanResponderRelease: (_, g) => { back(); if (g.dx > FAR) onSwipe(); },
      onPanResponderTerminate: back,
    });
  }, [x, disabled, onSwipe]);
  return (
    <View>
      {disabled ? null : (
        <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, opacity: x.interpolate({ inputRange: [0, 20], outputRange: [0, 1], extrapolate: 'clamp' }) }}>
          <Clay fill="sageBtn" shadow={null} style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 20 }}><Row style={{ gap: 8 }}><Icon name="check" c="onSage" /><Txt v="label" c="onSage">{label}</Txt></Row></Clay>
        </Animated.View>
      )}
      <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }] }}>{children}</Animated.View>
    </View>
  );
}

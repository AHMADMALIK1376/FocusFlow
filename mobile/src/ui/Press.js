import React from 'react';
import { Pressable } from 'react-native';

// A tappable area: shrinks a little while held, like the clay buttons in the design.
export default function Press({ onPress, label, role = 'button', disabled, scale = 0.97, style, children, selected, checked, ...rest }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled), ...(selected === undefined ? {} : { selected }), ...(checked === undefined ? {} : { checked }) }}
      {...rest}
      style={({ pressed }) => [style, disabled && { opacity: 0.5 }, pressed && { transform: [{ scale }] }]}
    >
      {children}
    </Pressable>
  );
}

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { alpha } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);

// toast('Attendance saved') or toast('Moved to Done', { action: 'Undo', onAction })
export function ToastProvider({ children }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState(null);
  const timer = useRef(null);
  const show = useCallback((text, opts = {}) => {
    clearTimeout(timer.current);
    setMsg({ text, ...opts });
    AccessibilityInfo.announceForAccessibility?.(text);
    timer.current = setTimeout(() => setMsg(null), opts.action ? 5000 : 2600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const bad = msg?.tone === 'focus';
  return (
    <Ctx.Provider value={show}>
      {children}
      {msg ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 152, alignItems: 'center' }}>
          <View style={{
            flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 20, backgroundColor: t.c.surface,
            boxShadow: t.shadow.glass, borderWidth: 1, borderColor: alpha(t.c[bad ? 'focus' : 'success'], 0.4), maxWidth: '100%',
          }}>
            <Icon name={bad ? 'triangle-alert' : 'circle-check'} size={18} c={bad ? 'focusInk' : 'successInk'} />
            <Txt v="label" style={{ flexShrink: 1 }}>{msg.text}</Txt>
            {msg.action ? (
              <Press label={msg.action} hitSlop={12} onPress={() => { setMsg(null); msg.onAction(); }}>
                <Txt v="label" c="brandInk" style={{ textDecorationLine: 'underline' }}>{msg.action}</Txt>
              </Press>
            ) : null}
          </View>
        </View>
      ) : null}
    </Ctx.Provider>
  );
}

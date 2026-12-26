import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { readJson, writeJson } from '@/lib/storage';
import { buildTheme, DEFAULT_PALETTE, MODES } from './palette';

const KEY = 'look';
const Ctx = createContext(null);

// The look is kept on this phone only: the web has its own Design Studio for the web's look.
export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [look, setLook] = useState({ mode: 'light', palette: DEFAULT_PALETTE });

  useEffect(() => {
    readJson(KEY).then((saved) => {
      if (saved && MODES.includes(saved.mode)) setLook({ mode: saved.mode, palette: saved.palette || DEFAULT_PALETTE });
    });
  }, []);

  const change = useCallback((patch) => setLook((cur) => {
    const next = { ...cur, ...patch };
    writeJson(KEY, next);
    return next;
  }), []);

  const scheme = look.mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : look.mode;
  const theme = useMemo(() => buildTheme(look.palette, scheme), [look.palette, scheme]);
  useEffect(() => { SystemUI.setBackgroundColorAsync(theme.c.canvas).catch(() => {}); }, [theme]);

  const value = useMemo(() => ({ ...theme, look, change }), [theme, look, change]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme() {
  const t = useContext(Ctx);
  if (!t) throw new Error('useTheme needs ThemeProvider');
  return t;
}

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { readJson, writeJson } from '@/lib/storage';
import { buildTheme, DEFAULT_PALETTE, MODES } from './palette';

const KEY = 'look';
const Ctx = createContext(null);

// The look is kept on this phone, so the app opens in it. Its colour is also the account's: see LookSync in app/_layout.js.
export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [look, setLook] = useState({ mode: 'light', palette: DEFAULT_PALETTE });
  const [known, setKnown] = useState(false); // the saved look has been read

  useEffect(() => {
    readJson(KEY).then((saved) => {
      if (saved && MODES.includes(saved.mode)) setLook({ ...saved, palette: saved.palette || DEFAULT_PALETTE });
    }).finally(() => setKnown(true));
  }, []);

  const change = useCallback((patch) => setLook((cur) => {
    const next = { ...cur, ...patch };
    writeJson(KEY, next);
    return next;
  }), []);

  const scheme = look.mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : look.mode;
  const theme = useMemo(() => buildTheme(look.palette, scheme, look.custom), [look.palette, look.custom, scheme]);
  useEffect(() => { SystemUI.setBackgroundColorAsync(theme.c.canvas).catch(() => {}); }, [theme]);

  const value = useMemo(() => ({ ...theme, look, lookKnown: known, change }), [theme, look, known, change]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme() {
  const t = useContext(Ctx);
  if (!t) throw new Error('useTheme needs ThemeProvider');
  return t;
}

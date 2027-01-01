// Who is signed in. status: 'loading' | 'out' | 'in'.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, post, setSessionOverHandler } from './api';
import { clearData } from './data';
import { claimFocus, forgetFocus, holdFocus, sendAllFocus } from './focusRun';
import { cancelLocal } from './notifications';
import { readJson, writeJson, remove } from './storage';

const KEY = 'session'; // { user, needsSetup }: who was signed in, never the login itself
const Ctx = createContext(null);

const REASONS = {
  TOKEN_EXPIRED: 'You were away for a while, so please log in again.',
  USER_NOT_FOUND: 'This account no longer exists.',
};

export function SessionProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, needsSetup: false, notice: '' });

  const save = useCallback((user, needsSetup) => {
    writeJson(KEY, { user, needsSetup });
    setState({ status: 'in', user, needsSetup, notice: '' });
  }, []);

  // ranOut: the server ended the sign-in, not the student.
  const leave = useCallback(async (notice = '', ranOut = false) => {
    if (ranOut) await holdFocus((await readJson(KEY))?.user?.email); else forgetFocus();
    await remove(KEY);
    await clearData();
    cancelLocal(ranOut);
    setState({ status: 'out', user: null, needsSetup: false, notice });
  }, []);

  useEffect(() => {
    setSessionOverHandler((code) => leave(REASONS[code] || 'Please log in again.', code !== 'USER_NOT_FOUND'));
    readJson(KEY).then((saved) => {
      if (!saved?.user) return setState((s) => ({ ...s, status: 'out' }));
      setState({ status: 'in', user: saved.user, needsSetup: Boolean(saved.needsSetup), notice: '' });
      // Check with the server in the background: an answer of "no" signs out, no answer changes nothing.
      return api('/auth/me')
        .then((me) => {
          const fresh = me.user || me;
          // This answer can come a minute later, so it only adds to whoever is signed in by then.
          if (fresh?.email) setState((s) => (s.status === 'in' && s.user?.email === saved.user.email ? { ...s, user: { ...s.user, ...fresh } } : s));
        })
        .catch(() => {});
    });
    return () => setSessionOverHandler(null);
  }, [leave, save]);

  const value = useMemo(() => ({
    ...state,
    signIn: async (user, { isNew = false } = {}) => { await clearData(); await claimFocus(user?.email); save(user, isNew); },
    finishSetup: () => save(state.user, false),
    renamed: (fullName) => save({ ...state.user, fullName }, state.needsSetup),
    signOut: async () => {
      await sendAllFocus(); // a finished focus session not sent yet would be lost
      // The server clears the cookie. If it cannot be reached the phone must not pretend it did.
      await post('/auth/logout');
      await leave();
    },
    accountDeleted: () => leave('Your account was deleted.'),
    clearNotice: () => setState((s) => ({ ...s, notice: '' })),
  }), [state, save, leave]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);

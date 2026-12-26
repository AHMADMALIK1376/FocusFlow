// The state of a form screen: the values, whether anything changed, a kept draft for new items, and
// the question "Leave without saving?" on Back.
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { goBack } from '@/ui/Screen';
import { readJson, remove, writeJson } from './storage';

export function useForm(initial, { draft, fallback = '/' } = {}) {
  const [values, setValues] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const key = draft ? `data:draft:${draft}` : null;
  const touched = useRef(new Set()); // the names of the values the person changed

  useEffect(() => {
    if (!key) return;
    readJson(key).then((saved) => { if (saved && !touched.current.size) { setValues((v) => ({ ...v, ...saved })); setDirty(true); } });
  }, [key]);
  useEffect(() => { if (key && dirty) writeJson(key, values); }, [key, dirty, values]);

  // The form can open on the copy saved on the phone. When the server's newer one arrives, everything the
  // person has not changed takes it, so saving never puts an old value back.
  const seed = draft ? null : JSON.stringify(initial);
  const seen = useRef(seed);
  useEffect(() => {
    if (seed === seen.current) return;
    seen.current = seed;
    const fresh = Object.entries(JSON.parse(seed)).filter(([k]) => !touched.current.has(k));
    setValues((v) => ({ ...v, ...Object.fromEntries(fresh) }));
  }, [seed]);

  const set = useCallback((patch) => {
    setDirty(true);
    setValues((v) => {
      const change = typeof patch === 'function' ? patch(v) : patch;
      Object.keys(change).forEach((k) => touched.current.add(k));
      return { ...v, ...change };
    });
  }, []);
  const leave = useCallback(() => { if (key) remove(key); setAsking(false); goBack(fallback); }, [key, fallback]);
  const back = useCallback(() => { if (dirty) setAsking(true); else goBack(fallback); }, [dirty, fallback]);
  // Only while this screen is in front: another one may be open on top of it.
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  }, [back]));

  return { values, set, dirty, back, leave, leaveProps: { open: asking, onClose: () => setAsking(false), onLeave: leave } };
}

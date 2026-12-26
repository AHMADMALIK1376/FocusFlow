// The state of a form screen: the values, whether anything changed, a kept draft for new items, and
// the question "Leave without saving?" on Back.
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { goBack } from '@/ui/Screen';
import { readJson, remove, writeJson } from './storage';

export function useForm(initial, { draft, fallback = '/' } = {}) {
  const [values, setValues] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const key = draft ? `data:draft:${draft}` : null;
  const touched = useRef(false);

  useEffect(() => {
    if (!key) return;
    readJson(key).then((saved) => { if (saved && !touched.current) { setValues((v) => ({ ...v, ...saved })); setDirty(true); } });
  }, [key]);
  useEffect(() => { if (key && dirty) writeJson(key, values); }, [key, dirty, values]);

  const set = useCallback((patch) => {
    touched.current = true;
    setDirty(true);
    setValues((v) => ({ ...v, ...(typeof patch === 'function' ? patch(v) : patch) }));
  }, []);
  const leave = useCallback(() => { if (key) remove(key); setAsking(false); goBack(fallback); }, [key, fallback]);
  const back = useCallback(() => { if (dirty) setAsking(true); else goBack(fallback); }, [dirty, fallback]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  }, [back]);

  return { values, set, dirty, back, leave, leaveProps: { open: asking, onClose: () => setAsking(false), onLeave: leave } };
}

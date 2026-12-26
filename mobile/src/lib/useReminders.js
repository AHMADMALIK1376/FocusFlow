import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { reminderState } from './notifications';

// Are this phone's reminders on? Looked at again every time the screen opens: it can change in the phone's Settings.
export function useReminders() {
  const [state, setState] = useState({ on: false, lastSet: null, supported: false, known: false });
  const check = useCallback(() => reminderState().then((s) => setState({ ...s, known: true })), []);
  useFocusEffect(useCallback(() => { check(); }, [check]));
  return { ...state, check };
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { router } from 'expo-router';
import { askDue, fromLms, lastReading, noteReading, readDue, saveReading, whatToRead } from '@/lib/lmsAttendance';
import { usePrefs } from '@/lib/prefs';
import { afterChange } from '@/lib/save';
import { useToast } from '@/ui/Toast';
import LmsPage from './LmsPage';

const GIVE_UP_MS = 120000;

// For a student who takes attendance from the LMS: reads it again, out of sight, when the app is opened.
// If the LMS wants a new sign-in it says so once a day and otherwise stays quiet.
export default function LmsAttendance() {
  const toast = useToast();
  const { prefs } = usePrefs();
  const on = fromLms(prefs);
  const [ask, setAsk] = useState(null);
  const busy = useRef(false);

  const look = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (readDue(await lastReading())) { setAsk(await whatToRead()); return; } // busy until it ends
    } catch { /* the next opening tries again */ }
    busy.current = false;
  }, []);
  const end = useCallback(() => { busy.current = false; setAsk(null); }, []);
  const signIn = useCallback(async () => {
    end();
    const last = await lastReading();
    if (!askDue(last)) return;
    await noteReading({ asked: Date.now() });
    toast('Sign in to your LMS again to bring in attendance', { tone: 'focus', action: 'Sign in', onAction: () => router.push('/settings/lms-attendance') });
  }, [end, toast]);

  useEffect(() => {
    if (!on) return undefined;
    look();
    const back = AppState.addEventListener('change', (s) => { if (s === 'active') look(); });
    return () => { back.remove(); end(); };
  }, [on, look, end]);
  useEffect(() => {
    if (!ask) return undefined;
    const timer = setTimeout(signIn, GIVE_UP_MS); // most likely waiting on Microsoft's page
    return () => clearTimeout(timer);
  }, [ask, signIn]);

  const heard = async (said) => {
    if (said.type === 'done') {
      try {
        const sum = await saveReading(said.courses, ask.subjectOf);
        if (sum.added || sum.changed) afterChange();
      } catch { /* the next opening tries again */ }
      end();
    } else if (said.type === 'login' || said.type === 'other') signIn();
    else if (said.type === 'failed') end();
  };
  if (!on || !ask) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}>
      <LmsPage ask={ask} onSay={heard} style={{ width: 360, height: 640 }} />
    </View>
  );
}

import React, { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Crash from '@/features/Crash';
import LmsAttendance from '@/features/LmsAttendance';
import { setLook } from '@/lib/alarms';
import { wearIcon } from '@/lib/appIcon';
import { settleFocus } from '@/lib/focusRun';
import { freshenLms } from '@/lib/lms';
import { listen, setNoteColour, syncReminders } from '@/lib/notifications';
import { usePrefs } from '@/lib/prefs';
import { SessionProvider, useSession } from '@/lib/session';
import { settleLook } from '@/theme/palette';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import Splash from '@/ui/Splash';
import { ToastProvider, useToast } from '@/ui/Toast';

SplashScreen.preventAutoHideAsync().catch(() => {});

export function ErrorBoundary(props) {
  return <SafeAreaProvider><ThemeProvider><Crash {...props} /></ThemeProvider></SafeAreaProvider>;
}

// Tells the alarm screen, which is not part of these screens, the app's colours and the student's buddy.
function AlarmLook() {
  const { c, folder, own } = useTheme();
  const { user } = useSession();
  const { prefs } = usePrefs();
  const buddy = prefs.profile.mascot || 'flo';
  const name = String(prefs.profile.displayName || user?.fullName || '').trim().split(/\s+/)[0];
  useEffect(() => { setLook({ buddy, name, colours: { heroStart: c.heroStart, brand: c.brand, brandInk: c.brandInk, onBrand: c.onBrand, surface: c.surface, ink: c.ink, muted: c.muted, logo: c.logo, canvas: c.canvas, highlight: c.highlight, folder: folder.brand.back, own } }); }, [c, folder, own, buddy, name]);
  return null;
}

// Keeps the colour the same here and on the account, so the website, the emails and the server's notifications match.
// Also hands it to the app icon. A colour that could not be saved (no internet) is tried again the next time the app opens.
function LookSync() {
  const { look, lookKnown, change, own } = useTheme();
  const { prefs, known, update } = usePrefs();
  useEffect(() => {
    if (!lookKnown || !known) return undefined;
    const next = settleLook(look, prefs.theme);
    if (next.look) { change(next.look); return undefined; }
    if (!next.push) return undefined;
    // A moment later, so looking through the colours does not save each one.
    const wait = setTimeout(() => update((p) => ({ ...p, theme: next.push })).catch(() => {}), 800);
    return () => clearTimeout(wait);
  }, [look, lookKnown, known, prefs.theme, change, update]);
  const seen = useRef(null);
  useEffect(() => {
    if (!lookKnown) return;
    wearIcon(own);
    setNoteColour(own);
    if (seen.current && seen.current !== own) syncReminders(); // the ones already waiting have the old colour
    seen.current = own;
  }, [own, lookKnown]);
  return null;
}

function Screens() {
  const t = useTheme();
  const toast = useToast();
  const { status, needsSetup } = useSession();
  const signedIn = status === 'in';
  const ready = signedIn && !needsSetup;

  // When the guards below close the screen someone is on, the router picks any open one, so say which.
  // After a log out that is Log in, which it picks by itself and which shows why.
  const started = useRef(false);
  useEffect(() => {
    if (status === 'loading') return;
    if (signedIn && needsSetup) router.replace('/setup');
    else if (!signedIn && !started.current) router.replace('/welcome');
    started.current = true;
  }, [status, signedIn, needsSetup]);
  // Taps on notifications: the app may still be opening, so it waits for the sign-in to be known.
  const open = useRef(null);
  useEffect(() => { open.current = ({ url, said, failed }) => { router.navigate(url); if (said) toast(said, failed ? { tone: 'focus' } : {}); }; });
  useEffect(() => {
    if (!ready) return undefined;
    let last = Date.now();
    syncReminders();
    settleFocus();
    freshenLms();
    // Android can keep the app open for weeks, so coming back to it also sets the week ahead again.
    const back = AppState.addEventListener('change', (s) => {
      if (s !== 'active' || Date.now() - last < 3600000) return;
      last = Date.now();
      syncReminders();
      settleFocus();
      freshenLms();
    });
    const stop = listen((x) => open.current(x));
    return () => { back.remove(); stop(); };
  }, [ready]);

  if (status === 'loading') return null;
  return (
    <>
      {ready ? <LookSync /> : null}
      {ready ? <AlarmLook /> : null}
      {ready ? <LmsAttendance /> : null}
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.c.canvas }, animation: 'slide_from_right' }}>
        <Stack.Protected guard={ready}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="subject/[id]" />
          <Stack.Screen name="subject/progress" />
          <Stack.Screen name="subject/edit" options={WINDOW} />
          <Stack.Screen name="deadline" options={WINDOW} />
          <Stack.Screen name="assignment" options={WINDOW} />
          <Stack.Screen name="assignments" />
          <Stack.Screen name="grades/index" />
          <Stack.Screen name="grades/[id]" />
          <Stack.Screen name="attendance/index" />
          <Stack.Screen name="attendance/[id]" />
          <Stack.Screen name="habits" />
          <Stack.Screen name="flashcards/index" />
          <Stack.Screen name="flashcards/[id]" />
          <Stack.Screen name="routine" />
          <Stack.Screen name="days-off" />
          <Stack.Screen name="alarms/index" />
          <Stack.Screen name="alarms/sound" />
          <Stack.Screen name="alarms/wake" />
          <Stack.Screen name="alarms/background" />
          <Stack.Screen name="answer" options={{ animation: 'fade' }} />
          <Stack.Screen name="focus" />
          <Stack.Screen name="focus-history" />
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/profile" options={WINDOW} />
          <Stack.Screen name="settings/reminders" />
          <Stack.Screen name="settings/appearance" />
          <Stack.Screen name="settings/lms" />
          <Stack.Screen name="settings/lms-attendance" />
          <Stack.Screen name="settings/language" />
          <Stack.Screen name="settings/delete" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && needsSetup}>
          <Stack.Screen name="setup" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="scan" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
          <Stack.Screen name="login" />
          <Stack.Screen name="signup" />
          <Stack.Screen name="verify" />
          <Stack.Screen name="forgot" />
        </Stack.Protected>
        <Stack.Screen name="reset" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="+not-found" />
      </Stack>
    </>
  );
}

// The edit windows lie over the page they were opened from.
const WINDOW = { presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } };

const Opening = () => <Splash ready={useSession().status !== 'loading'} />;

export default function RootLayout() {
  const [loaded, failed] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold });
  if (!loaded && !failed) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SessionProvider>
          <ToastProvider>
            <Screens />
            <Opening />
          </ToastProvider>
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

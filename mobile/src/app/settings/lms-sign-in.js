import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { api, post } from '@/lib/api';
import { useAction } from '@/lib/data';
import { endedAtHome, firstLook, isKeyLink, launchUrl } from '@/lib/lms';
import { signInScript } from '@/lib/lmsReader';
import { afterChange } from '@/lib/save';
import { GUTTER } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, IconTile, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import Icon from '@/ui/Icon';
import { BackHeader, goBack } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

const WRONG = {
  refused: 'Your LMS does not let FocusFlow connect right now. Try again later.',
  home: 'You are signed in, but the LMS did not give FocusFlow its key. Try again.',
  offline: 'The LMS did not open. Check your internet and try again.',
};
const coursesText = ({ courses, problem, slow }) => {
  if (problem) return problem;
  if (slow) return 'Your courses are still being added. They will appear in Subjects soon.';
  return courses ? `${courses} ${courses === 1 ? 'course' : 'courses'} found and added to FocusFlow` : 'The LMS shows no courses for this semester yet';
};
const Check = ({ ok = true, busy, children }) => {
  const t = useTheme();
  return <Row style={{ gap: 10 }}>{busy ? <ActivityIndicator size="small" color={t.c.brand} /> : <Icon name={ok ? 'circle-check' : 'triangle-alert'} size={18} c={ok ? 'successInk' : 'focusInk'} />}<Txt v="bodySm" style={{ flex: 1 }}>{children}</Txt></Row>;
};

// The student signs in on the university's page, here in the app. When the LMS hands over its key the page closes by itself,
// the server tries the key, and the student sees that it worked.
export default function LmsSignIn() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [page, setPage] = useState(null); // { site, uri }: what the LMS page shows
  const [step, setStep] = useState('sign'); // sign | checking | done
  const [problem, setProblem] = useState('');
  const [who, setWho] = useState('');
  const [found, setFound] = useState(null); // what firstLook() said, once it is known
  const caught = useRef(false); // one key per opening
  const again = useRef(0);
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);

  const connect = useAction(async (text) => {
    setStep('checking');
    const r = await post('/lms/connect', { text });
    setWho(r.name || '');
    setFound(null);
    setStep('done');
    toast('LMS login successful');
    afterChange();
    const look = await firstLook(() => here.current).catch(() => ({ courses: 0, problem: '', slow: true }));
    if (!here.current) return;
    setFound(look);
    afterChange(); // show the new subjects and assignments
  });
  const start = useAction(async () => {
    caught.current = false; again.current = 0;
    connect.setError(null); setProblem(''); setStep('sign'); setPage(null);
    const s = await api('/lms/status');
    if (!s.available) throw new Error('Connecting to a university LMS is not switched on for FocusFlow yet.');
    setPage({ site: new URL(s.site).origin, uri: launchUrl(s.site) });
  });
  const { run } = start;
  useEffect(() => { run(); }, [run]);

  const take = (url) => {
    if (caught.current || !isKeyLink(url)) return;
    caught.current = true;
    connect.run(url);
  };
  const mayOpen = ({ url }) => {
    if (isKeyLink(url)) { take(url); return false; }
    if (/^(https|about|blob|data):/i.test(url)) return true;
    Linking.openURL(url).catch(() => {}); // such as Microsoft's Authenticator app
    return false;
  };
  const arrived = ({ nativeEvent: { url } }) => {
    if (caught.current || !endedAtHome(url, page.site)) return;
    if (again.current >= 2) { setProblem(WRONG.home); return; }
    again.current += 1;
    setPage({ ...page, uri: launchUrl(page.site) });
  };

  const error = start.error || (step !== 'done' && connect.error) || problem;
  return (
    <View style={{ flex: 1, backgroundColor: t.c.canvas, paddingTop: insets.top + 24, paddingBottom: insets.bottom, gap: 16 }}>
      <View style={{ paddingHorizontal: GUTTER, gap: 16 }}>
        <BackHeader title="LMS sign-in" />
        {step === 'done' ? (
          <Card tone="sage" pad={20}>
            <View style={{ gap: 14 }}>
              <Row style={{ gap: 12 }}>
                <IconTile name="circle-check" fill="surface" c="ink" flat radius={12} />
                <View style={{ flex: 1, gap: 2 }}><Txt v="card" style={{ fontSize: 18 }} accessibilityLiveRegion="polite">LMS login successful</Txt><Txt v="bodySm">FocusFlow is connected to your university LMS.</Txt></View>
              </Row>
              <View style={{ gap: 8 }}>
                <Check>{`Connection test passed: your LMS answered${who ? ` as ${who}` : ''}`}</Check>
                <Check busy={!found} ok={!found?.problem}>{found ? coursesText(found) : 'Adding your courses and assignments. This can take a minute, and you can leave this page.'}</Check>
              </View>
              <Button size="md" onPress={() => goBack('/settings/lms')}>Done</Button>
            </View>
          </Card>
        ) : error ? (
          <Card><View style={{ gap: 12 }}><Txt v="label" c="focusInk" accessibilityLiveRegion="polite">{error}</Txt><Button kind="neu" size="md" onPress={() => run()} busy={start.busy}>Try again</Button></View></Card>
        ) : step === 'checking' || !page ? (
          <Row style={{ gap: 12 }}><ActivityIndicator color={t.c.brand} /><Txt v="bodySm" style={{ flex: 1 }} accessibilityLiveRegion="polite">{page ? 'You are signed in. Testing the connection' : 'Opening your LMS'}</Txt></Row>
        ) : (
          <Txt v="bodySm">Sign in on your university&apos;s page. It closes by itself when you are done. FocusFlow never sees your password.</Txt>
        )}
      </View>
      {page && step === 'sign' && !error ? (
        <WebView
          testID="lms-page"
          source={{ uri: page.uri }}
          originWhitelist={['*']}
          setSupportMultipleWindows={false}
          injectedJavaScript={signInScript(page.site)}
          onShouldStartLoadWithRequest={mayOpen}
          onLoadEnd={arrived}
          onHttpError={({ nativeEvent: e }) => { if (e.statusCode >= 400 && e.url.startsWith(`${page.site}/admin/tool/mobile/launch.php`)) setProblem(WRONG.refused); }}
          // A slow phone can let the key's link through to the page, which cannot open it: it is caught here too.
          onError={({ nativeEvent: e }) => { if (isKeyLink(e.url)) take(e.url); else if (!caught.current) setProblem(WRONG.offline); }}
          style={{ flex: 1 }}
        />
      ) : null}
    </View>
  );
}

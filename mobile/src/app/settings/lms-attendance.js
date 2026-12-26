import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAction } from '@/lib/data';
import { chooseSource, readingText, saveReading, whatToRead } from '@/lib/lmsAttendance';
import { usePrefs } from '@/lib/prefs';
import { afterChange } from '@/lib/save';
import { GUTTER } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import LmsPage from '@/features/LmsPage';
import { Card, IconTile, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import { BackHeader, goBack } from '@/ui/Screen';
import Txt from '@/ui/Txt';

const WRONG = {
  other: 'The LMS is signed in as a different student. Log out on the page below, then sign in with your own account.',
  who: 'The LMS page looks different from what FocusFlow expects, so nothing was read.',
  offline: 'The LMS did not open. Check your internet and try again.',
};

// The student signs in on the university's page; the app then reads each course's Attendance page and saves it.
export default function LmsAttendanceSignIn() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { update } = usePrefs();
  const [ask, setAsk] = useState(null);
  const [step, setStep] = useState('sign'); // sign | reading | saving | done
  const [problem, setProblem] = useState('');
  const [found, setFound] = useState('');

  const start = useAction(async () => { setProblem(''); setStep('sign'); setAsk(null); setAsk(await whatToRead()); });
  const { run } = start;
  useEffect(() => { run(); }, [run]);

  const save = useAction(async (courses) => {
    setStep('saving');
    const sum = await saveReading(courses, ask.subjectOf);
    if (sum.failed === courses.length) throw new Error('Your Attendance pages could not be read. Try again in a minute.');
    if (!sum.pages) throw new Error(readingText(sum)); // nothing to take attendance from, so the choice stays as it was
    await chooseSource('lms', update);
    setFound(readingText(sum));
    setStep('done');
    afterChange();
  });
  const heard = (said) => {
    if (said.type === 'done') { setProblem(''); save.run(said.courses); }
    else if (said.type === 'reading') { setProblem(''); setStep('reading'); }
    else if (said.type === 'login') setStep('sign');
    else setProblem(WRONG[said.type === 'other' ? 'other' : said.why] || 'The LMS page could not be read. Try again.');
  };

  const error = start.error || save.error || problem;
  const working = !error && (step === 'reading' || step === 'saving');
  const showPage = ask && !start.error && !save.error && (step === 'sign' || step === 'reading');
  return (
    <View style={{ flex: 1, backgroundColor: t.c.canvas, paddingTop: insets.top + 24, paddingBottom: insets.bottom, gap: 16 }}>
      <View style={{ paddingHorizontal: GUTTER, gap: 16 }}>
        <BackHeader title="LMS attendance" />
        {step === 'done' ? (
          <Card tone="sage" pad={20}>
            <View style={{ gap: 14 }}>
              <Row style={{ gap: 12 }}>
                <IconTile name="circle-check" fill="surface" c="ink" flat radius={12} />
                <View style={{ flex: 1, gap: 2 }}><Txt v="card" style={{ fontSize: 18 }}>Attendance comes from your LMS</Txt><Txt v="bodySm">{found}</Txt></View>
              </Row>
              <Button size="md" onPress={() => goBack('/settings/lms')}>Done</Button>
            </View>
          </Card>
        ) : error ? (
          <Card><View style={{ gap: 12 }}><Txt v="label" c="focusInk" accessibilityLiveRegion="polite">{error}</Txt><Button kind="neu" size="md" onPress={() => run()} busy={start.busy}>Try again</Button></View></Card>
        ) : working || !ask ? (
          <Row style={{ gap: 12 }}><ActivityIndicator color={t.c.brand} /><Txt v="bodySm" style={{ flex: 1 }} accessibilityLiveRegion="polite">{!ask ? 'Opening your LMS' : step === 'saving' ? 'Saving your attendance' : 'Reading your Attendance pages. This can take a minute.'}</Txt></Row>
        ) : (
          <Txt v="bodySm">Sign in on your university&apos;s page. If Microsoft asks to keep you signed in, choose Yes, so you are asked less often. FocusFlow never sees your password.</Txt>
        )}
      </View>
      {showPage ? <LmsPage ask={ask} onSay={heard} style={{ flex: 1 }} /> : null}
    </View>
  );
}

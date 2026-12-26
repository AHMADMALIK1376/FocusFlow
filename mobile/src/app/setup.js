import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import BuddyPicker from '@/features/BuddyPicker';
import { Problem } from '@/features/AuthFrame';
import { useAction, useData } from '@/lib/data';
import { toNumber } from '@/lib/forms';
import { turnOn } from '@/lib/notifications';
import { activeWorkspace, PROGRAMS, renameWorkspace, SEMESTERS, usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { readJson, remove, writeJson } from '@/lib/storage';
import { SUBJECT_COLOURS } from '@/theme/tokens';
import { alpha } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, Flo, Logo, Pill, Row, Stepper } from '@/ui/bits';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import Decor from '@/ui/Decor';
import { Field, Select } from '@/ui/Field';
import Icon from '@/ui/Icon';
import Screen from '@/ui/Screen';
import Txt from '@/ui/Txt';

const PRONOUNS = ['She/her', 'He/him', 'They/them', 'Prefer not to say'];
const KEY = 'data:draft:setup';
const STEPS = ['study', 'you', 'buddy', 'timetable', 'nudge'];
const EMPTY = { step: 0, university: '', program: '', semester: '', name: '', username: '', age: '', pronouns: '', mascot: null };

// The five first-time screens. What is typed is kept, so closing the app half way loses nothing.
export default function Setup() {
  const { finishSetup } = useSession();
  const { update } = usePrefs();
  const [v, setV] = useState(EMPTY);
  const [tried, setTried] = useState(false);
  const [after, setAfter] = useState(null); // where to go when set-up is done
  const top = useRef(null);
  const subjects = useData('/subjects').data;
  const step = STEPS[v.step];
  const set = useCallback((patch) => setV((cur) => { const next = { ...cur, ...patch }; writeJson(KEY, next); return next; }), []);
  const go = useCallback((n) => { setTried(false); set({ step: n }); }, [set]);

  useEffect(() => { top.current?.scrollTo({ y: 0, animated: false }); }, [v.step]);
  useEffect(() => { readJson(KEY).then((saved) => { if (saved) setV({ ...EMPTY, ...saved }); }); }, []);
  // Coming back from the scanner with subjects saved: the timetable step is done.
  const had = useRef(0);
  const count = subjects?.length || 0;
  useFocusEffect(useCallback(() => { if (step === 'timetable' && count > had.current) go(4); had.current = count; }, [step, count, go]));
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (!v.step) return false; go(v.step - 1); return true; });
    return () => sub.remove();
  }, [v.step, go]));

  const age = toNumber(v.age);
  const bad = {
    university: v.university.trim() ? '' : 'Type your university, or a name for your workspace',
    name: v.name.trim() ? '' : 'Type your name',
    age: !v.age.trim() || (Number.isInteger(age) && age >= 10 && age <= 100) ? '' : 'Type your age as a number',
  };
  const next = (...keys) => () => { setTried(true); if (!keys.some((k) => bad[k])) go(v.step + 1); };

  const save = useAction(async () => {
    setTried(true);
    if (bad.name) return;
    await update((p) => ({
      ...renameWorkspace(activeWorkspace(p).id, v.university)(p),
      onboardingComplete: true, // so the web app does not ask the same things again
      profile: {
        ...p.profile, displayName: v.name.trim(), username: v.username.trim(), university: v.university.trim(), program: v.program, semester: v.semester,
        age: age ?? p.profile.age, pronouns: v.pronouns === 'Prefer not to say' ? '' : v.pronouns, mascot: v.mascot, avatarUrl: null,
      },
    }));
    go(3);
  });
  const finish = async () => { await remove(KEY); finishSetup(); if (after) setTimeout(() => router.push(after), 0); };
  const remind = useAction(async () => { await turnOn(); await finish(); });

  const sun = step !== 'you';
  const pose = { study: 'book', you: 'happy', timetable: 'calendar' }[step];
  const short = step === 'buddy' ? 8 : 72;
  const steps = v.step < 2 ? [2, v.step] : [3, v.step - 2];
  const titles = { study: 'Where do you study?', you: 'About you', buddy: 'Pick your study buddy', timetable: 'Bring in your timetable' };
  const texts = { study: 'We use this to set up your semester.', you: 'So Flo knows what to call you.', timetable: 'Take a screenshot of your university portal. We read it for you.' };

  return (
    <Screen ref={top} onRefresh={null} decor={<Decor tone={sun ? 'sun' : 'sage'} pose={pose} bare={step === 'buddy'} />} head={<Row><Logo withName name={v.step ? v.university.trim() || undefined : undefined} /></Row>}>
      <View style={{ gap: 14, marginTop: short }}>
        <Stepper steps={steps[0]} current={steps[1]} />
        {titles[step] ? <Txt v="screen" style={{ fontSize: 28, lineHeight: 34 }} accessibilityRole="header">{titles[step]}</Txt> : null}
        {texts[step] ? <Txt>{texts[step]}</Txt> : null}
      </View>

      {step === 'study' ? (
        <View style={{ gap: 16 }}>
          <Field label="University or workspace name" placeholder="Iqra University" value={v.university} onChangeText={(university) => set({ university })} autoCapitalize="words" maxLength={60} error={tried ? bad.university : ''} />
          <Select label="Program" value={v.program} placeholder="Choose your program" options={PROGRAMS} onChange={(program) => set({ program })} />
          <Select label="Semester" value={v.semester} placeholder="Choose your semester" options={SEMESTERS} onChange={(semester) => set({ semester })} />
        </View>
      ) : null}
      {step === 'you' ? (
        <View style={{ gap: 16 }}>
          <Field label="Full name" placeholder="Your name" value={v.name} onChangeText={(name) => set({ name })} autoCapitalize="words" autoComplete="name" maxLength={80} error={tried ? bad.name : ''} />
          <Field label="Username" placeholder="Pick a username" value={v.username} onChangeText={(username) => set({ username: username.replace(/\s/g, '') })} autoCapitalize="none" autoCorrect={false} maxLength={30} />
          <Field label="Age" placeholder="Your age" value={v.age} onChangeText={(x) => set({ age: x })} keyboardType="number-pad" maxLength={3} error={tried ? bad.age : ''} />
          <View style={{ gap: 10 }}>
            <Row style={{ gap: 4, paddingHorizontal: 4 }}><Txt v="label">Pronouns</Txt><Txt v="caption" c="muted">(optional)</Txt></Row>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {PRONOUNS.map((p) => <Pill key={p} active={v.pronouns === p} onPress={() => set({ pronouns: v.pronouns === p ? '' : p })}>{p}</Pill>)}
            </View>
          </View>
          <Row style={{ gap: 8, paddingHorizontal: 4 }}><Icon name="lock" size={18} /><Txt v="bodySm" style={{ flex: 1, fontFamily: 'Nunito_700Bold' }}>Used only to personalise FocusFlow for you.</Txt></Row>
        </View>
      ) : null}
      {step === 'buddy' ? (
        <>
          <Field label="What should we call you?" placeholder="Your name" value={v.name} onChangeText={(name) => set({ name })} autoCapitalize="words" maxLength={80} error={tried ? bad.name : ''} />
          <BuddyPicker value={v.mascot} onChange={(mascot) => set({ mascot })} />
        </>
      ) : null}
      {step === 'timetable' ? <TimetablePicture /> : null}
      {step === 'nudge' ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 }}>
          <Flo pose="happy" size={150} />
          <Txt v="screen" center style={{ fontSize: 28, lineHeight: 34 }} accessibilityRole="header">Want a nudge before class?</Txt>
          <Card style={{ alignSelf: 'stretch' }}>
            <Row style={{ gap: 12, alignItems: 'flex-start' }} accessible accessibilityLabel="Sample reminder">
              <Clay fill="brand" shadow={null} radius={12} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icon name="bell" c="logo" /></Clay>
              <View style={{ flex: 1 }}>
                <Row style={{ justifyContent: 'space-between' }}><Txt v="micro" c="muted">FocusFlow</Txt><Txt v="micro" c="muted">now</Txt></Row>
                <Txt v="label" style={{ fontSize: 15 }}>Database Systems in 60 minutes</Txt>
                <Txt v="bodySm" c="muted">Room 204</Txt>
              </View>
            </Row>
          </Card>
        </View>
      ) : <View style={{ flex: 1 }} />}

      <View style={{ gap: 12 }}>
        {step === 'study' ? <Button onPress={next('university')}>Continue</Button> : null}
        {step === 'you' ? <><Button onPress={next('name', 'age')}>Continue</Button><Button kind="ghost" size="md" onPress={() => go(0)}>Back</Button></> : null}
        {step === 'buddy' ? <><Problem>{save.error}</Problem><Button onPress={() => save.run()} busy={save.busy}>Continue</Button></> : null}
        {step === 'timetable' ? (
          <>
            <Button icon="scan-line" onPress={() => { setAfter(null); router.push('/scan?kind=timetable'); }}>Scan a screenshot</Button>
            <Button kind="neu" onPress={() => { setAfter('/subject/edit'); go(4); }}>Add subjects myself</Button>
            <Button kind="ghost" size="md" onPress={() => { setAfter(null); go(4); }}>Skip for now</Button>
          </>
        ) : null}
        {step === 'nudge' ? <><Button icon="bell" onPress={() => remind.run()} busy={remind.busy}>Turn on reminders</Button><Button kind="ghost" size="md" onPress={finish}>Not now</Button></> : null}
      </View>
    </Screen>
  );
}

const [BLUE, GREEN, PURPLE, ORANGE] = SUBJECT_COLOURS.map((c) => c.hex);
const GRID = [BLUE, 0, PURPLE, 0, GREEN, 0, ORANGE, 0, BLUE, 0, GREEN, 0];
const FOUND = [['Database Systems', '11:00 AM', BLUE], ['Data Structures', '9:00 AM', GREEN], ['Operating Systems', '2:00 PM', PURPLE]];

function TimetablePicture() {
  const t = useTheme();
  return (
    <Clay fill={t.c.sageLight} shadow={null} style={{ paddingVertical: 20, paddingHorizontal: 16 }} accessible accessibilityRole="image" accessibilityLabel="A timetable screenshot turning into your classes">
      <Row style={{ gap: 10, justifyContent: 'space-between' }}>
        <Clay shadow="neuSm" radius={20} style={{ width: 116, padding: 10 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
            {GRID.map((c, i) => <View key={i} style={{ width: 28, height: 20, borderRadius: 6, backgroundColor: c || alpha(t.c.ink, 0.09) }} />)}
          </View>
        </Clay>
        <Clay fill="sun" shadow="neuSm" radius={99} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}><Icon name="chevron-right" c="onSun" /></Clay>
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          {FOUND.map(([name, time, color]) => (
            <View key={name} style={{ borderRadius: 99, overflow: 'hidden', backgroundColor: color, paddingLeft: 8 }}>
              <View style={{ backgroundColor: t.c.surface, borderRadius: 99, paddingVertical: 8, paddingHorizontal: 12 }}>
                <Txt v="caption" numberOfLines={1} style={{ fontFamily: 'Nunito_800ExtraBold' }}>{name}</Txt>
                <Txt v="micro" c="muted">{time}</Txt>
              </View>
            </View>
          ))}
        </View>
      </Row>
    </Clay>
  );
}

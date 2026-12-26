import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Linking, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import Reading from '@/features/scan/Reading';
import Review from '@/features/scan/Review';
import { KINDS, readText, readWords } from '@/features/scan/scan';
import { useAll } from '@/lib/data';
import { usePrefs } from '@/lib/prefs';
import { readPicture } from '@/lib/readPicture';
import { isCurrent } from '@/lib/study';
import { useTheme } from '@/theme/ThemeProvider';
import { Logo, Row } from '@/ui/bits';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import Decor from '@/ui/Decor';
import { Field } from '@/ui/Field';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Screen, { BackHeader, goBack } from '@/ui/Screen';
import { BigMessage } from '@/ui/Status';
import Txt from '@/ui/Txt';

const PICTURE = { mediaTypes: ['images'], quality: 1 };
const NONE = [];

function KindTile({ kind, on, onPress }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} label={kind.title} selected={on} style={{ flexBasis: '45%', flexGrow: 1, borderRadius: 32, borderWidth: 2, padding: 2, borderColor: on ? t.c.brand : 'transparent' }}>
      <Clay fill={on ? t.c.sageLight : 'surface'} shadow="neuSm" style={{ height: 104, paddingHorizontal: 18, justifyContent: 'center', gap: 12 }}>
        <Clay fill={on ? 'surface' : 'canvas'} shadow={null} radius={14} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icon name={kind.icon} /></Clay>
        <Txt v="label" c={on ? 'onSage' : 'ink'} style={{ fontSize: 15 }}>{kind.title}</Txt>
      </Clay>
    </Press>
  );
}

export default function Scan() {
  const params = useLocalSearchParams();
  const [id, setId] = useState(KINDS[params.kind] ? params.kind : 'timetable');
  const [step, setStep] = useState('pick'); // pick | paste | reading | failed | camera | review
  const [text, setText] = useState('');
  const [found, setFound] = useState(null);
  const [problem, setProblem] = useState('');
  const job = useRef(0); // goes up on Cancel, so a late answer is ignored
  const kind = KINDS[id];
  const { prefs } = usePrefs();
  const d = useAll({ subjects: '/subjects', exams: '/exams', grades: '/grades', assignments: '/assignments' });
  const ctx = useMemo(() => ({ subjects: (d.subjects || NONE).filter(isCurrent), exams: d.exams || NONE, grades: d.grades || NONE, cards: d.assignments || NONE }), [d.subjects, d.exams, d.grades, d.assignments]);
  const opts = useMemo(() => ({ subjectId: params.subject || '', term: prefs.profile.semester || '' }), [params.subject, prefs.profile.semester]);

  const show = useCallback((out) => {
    setFound(out);
    setStep(out.rows.length ? 'review' : 'failed');
  }, []);
  const read = useCallback(async (uri) => {
    job.current += 1;
    const mine = job.current;
    setProblem('');
    setStep('reading');
    try {
      const words = await readPicture(uri);
      if (mine === job.current) show(readWords(kind, words, ctx, opts));
    } catch (e) {
      if (mine === job.current) { setProblem(e.message); setFound(null); setStep('failed'); }
    }
  }, [kind, ctx, opts, show]);

  // Android can close the app while the camera is open; the picture is then waiting here.
  const reader = useRef(read);
  useEffect(() => { reader.current = read; });
  useEffect(() => {
    ImagePicker.getPendingResultAsync?.().then((r) => { const a = r?.assets?.[0]; if (a) reader.current(a.uri); }).catch(() => {});
  }, []);

  const take = (result) => { const a = result.canceled ? null : result.assets?.[0]; if (a) read(a.uri); };
  const choose = () => ImagePicker.launchImageLibraryAsync(PICTURE).then(take).catch(() => { setProblem('Your pictures could not be opened.'); setStep('failed'); });
  const photo = async () => {
    try {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) return setStep('camera');
      return take(await ImagePicker.launchCameraAsync(PICTURE));
    } catch { setProblem('The camera could not be opened. You can choose a screenshot instead.'); return setStep('failed'); }
  };

  const back = useCallback(() => {
    job.current += 1;
    if (step === 'pick') goBack(); else setStep(step === 'review' && text ? 'paste' : 'pick');
  }, [step, text]);
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  }, [back]));

  if (d.error || d.loading) return <Screen data={d} onRefresh={null} loadingTiles={4} head={<BackHeader title="Scan a screenshot" icon="x" />} />;
  if (step === 'review') return <Review kind={kind} found={found} ctx={ctx} opts={opts} onBack={back} onSaved={() => goBack()} />;
  const workspace = <Row><Logo withName name={prefs.profile.university || undefined} /></Row>;

  if (step === 'reading') {
    return (
      <Screen onRefresh={null} decor={<Decor pose="scan" />} head={workspace}>
        <Reading title={kind.reading} />
        <Button kind="ghost" size="md" onPress={back}>Cancel</Button>
      </Screen>
    );
  }
  if (step === 'camera') {
    return (
      <Screen onRefresh={null} decor={<Decor />} head={workspace}>
        <BigMessage pose="camera" chip="Permission error" title="Camera access is off" text="FocusFlow needs the camera to scan a screenshot or photo. Turn it on in Settings.">
          <Button onPress={() => { Linking.openSettings().catch(() => {}); setStep('pick'); }}>Open Settings</Button>
          <Button kind="neu" onPress={back}>Not now</Button>
        </BigMessage>
      </Screen>
    );
  }
  if (step === 'failed') {
    return (
      <Screen onRefresh={null} decor={<Decor />} head={workspace}>
        <BigMessage pose="sorry" title="We could not read this" text={problem || (text ? 'We found nothing we could use in that text. Copy the whole table, with its dates or codes.' : 'Try a sharper screenshot, or paste the text instead')}>
          <Button onPress={() => setStep(text ? 'paste' : 'pick')}>Try again</Button>
          {text ? null : <Button kind="neu" onPress={() => setStep('paste')}>Paste text instead</Button>}
        </BigMessage>
      </Screen>
    );
  }
  if (step === 'paste') {
    return (
      <Screen onRefresh={null} head={<BackHeader title="Paste text" onBack={() => { setText(''); setStep('pick'); }} />}
        dock={<Button disabled={!text.trim()} onPress={() => show(readText(kind, text, ctx, opts))}>Read it</Button>}>
        <Field label={kind.rules.pasteLabel} hint={kind.rules.pasteHint} placeholder={kind.rules.pastePlaceholder} value={text} onChangeText={setText} multiline autoFocus autoCorrect={false} numberOfLines={10} />
      </Screen>
    );
  }
  return (
    <Screen onRefresh={null} decor={<Decor pose="scan" />} head={workspace}>
      <View style={{ marginTop: 72 }}><BackHeader title="Scan a screenshot" icon="x" /></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginHorizontal: -4, marginTop: 12 }}>
        {Object.entries(KINDS).map(([k, x]) => <KindTile key={k} kind={x} on={k === id} onPress={() => setId(k)} />)}
      </View>
      <View style={{ gap: 10, paddingHorizontal: 4 }}>
        <Txt v="bodySm">Works best with a clear screenshot from your university portal.</Txt>
        <Row style={{ gap: 8 }}><Icon name="lock" size={18} /><Txt v="bodySm" style={{ flex: 1, fontFamily: 'Poppins_600SemiBold' }}>Read on your phone. Nothing is sent to any AI.</Txt></Row>
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ gap: 12 }}>
        <Button icon="image" onPress={choose}>Choose a screenshot</Button>
        <Button kind="neu" icon="camera" onPress={photo}>Take a photo</Button>
        <Button kind="ghost" size="md" onPress={() => setStep('paste')}>Paste text instead</Button>
      </View>
    </Screen>
  );
}

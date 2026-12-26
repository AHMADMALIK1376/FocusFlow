// Where the answer buttons of an alarm land: saves the answer, then shows the page it is about.
import { useEffect } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { answerData } from '@/lib/alarms';
import { api } from '@/lib/api';
import { saveAnswer } from '@/lib/notifications';
import Screen from '@/ui/Screen';
import { Loading } from '@/ui/Status';
import { useToast } from '@/ui/Toast';

const SAY = ['Present', 'Absent', 'Cancelled', 'submitted'];

export default function Answer() {
  const { id, say } = useLocalSearchParams();
  const toast = useToast();
  useEffect(() => {
    (async () => {
      const data = SAY.includes(say) ? answerData(id, String(id).startsWith('att:') ? await api('/subjects').catch(() => []) : []) : null;
      const done = data ? await saveAnswer(say, data) : { url: '/', said: 'Your answer was not saved. Please answer here.', failed: true };
      router.dismissTo('/');
      if (done.url !== '/') router.navigate(done.url);
      toast(done.said, done.failed ? { tone: 'focus' } : {});
    })();
    // Once for each opening: the answer must not be sent again when the screen draws again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, say]);
  return <Screen onRefresh={null}><Loading /></Screen>;
}

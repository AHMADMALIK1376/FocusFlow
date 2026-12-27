import { useEffect, useRef } from 'react';

// Asks again every `ms`, and at once when the student comes back to the page. One question at a time.
// `again` (from the answer, in ms) asks sooner: the sharer's page needs its new code the moment the old one ends.
export function usePoll(ask, ms, on = true) {
  const latest = useRef(ask);
  latest.current = ask;
  useEffect(() => {
    if (!on) return undefined;
    let timer;
    let busy = false;
    let stopped = false;
    const run = async () => {
      if (busy) return;
      busy = true;
      clearTimeout(timer);
      const again = await latest.current().catch(() => null);
      busy = false;
      if (!stopped) timer = setTimeout(run, Math.min(ms, again || ms));
    };
    const back = () => { if (document.visibilityState === 'visible') run(); };
    run();
    document.addEventListener('visibilitychange', back);
    window.addEventListener('online', back);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('online', back);
    };
  }, [ms, on]);
}

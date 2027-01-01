import { useEffect, useRef, useState } from 'react';
import { wearIcon } from '@/lib/appIcon';
import { setNoteColour, syncReminders } from '@/lib/notifications';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { colourKey, settleLook } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';

// Keeps the colour the same here and on the account, so the website, the emails and the server's notifications match.
// Also hands it to the app icon. A colour that could not be saved (no internet) is tried again the next time the app opens.
export default function LookSync() {
  const { look, lookKnown, change, own } = useTheme();
  const { prefs, known, update } = usePrefs();
  const who = useSession().user?.email;
  const latest = useRef(look);
  const saving = useRef(false); // one save at a time, or a slow older one could land last
  const here = useRef(true);
  const [turn, setTurn] = useState(0);
  useEffect(() => { latest.current = look; }, [look]);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);

  useEffect(() => {
    if (!lookKnown || !known || !who || saving.current) return undefined;
    const next = settleLook(look, prefs.theme, who);
    if (next.look) { change(next.look); return undefined; }
    if (!next.push) return undefined;
    const save = async () => {
      saving.current = true;
      const from = latest.current;
      let sent = null;
      let failed = false;
      try {
        // Asked again with the account's newest copy: the one on this phone may be old.
        await update((p) => {
          if (!here.current) return p; // logged out meanwhile
          sent = settleLook(latest.current, p.theme, who).push || null;
          return sent ? { ...p, theme: sent } : p;
        });
      } catch { failed = true; }
      saving.current = false;
      if (!here.current) return;
      if (sent && !failed) change({ saved: colourKey(sent) });
      if (!failed || latest.current !== from) setTurn((n) => n + 1); // look again: something may have changed meanwhile
    };
    // A moment later, so looking through the colours does not save each one.
    const wait = setTimeout(save, 800);
    return () => clearTimeout(wait);
  }, [look, lookKnown, known, prefs.theme, who, turn, change, update]);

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

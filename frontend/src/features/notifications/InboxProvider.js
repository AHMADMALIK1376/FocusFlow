// The student's notifications, loaded once for the bell in the top bar and the notifications page.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { notifyAPI } from "../../services/api";
import { unreadCount, withAllRead, withAnswer, withRead } from "./inboxLogic";

const EVERY_MS = 5 * 60 * 1000;
const nothing = async () => {};
const InboxContext = createContext({ items: null, ready: true, error: "", unread: 0, refresh: nothing, setRead: nothing, readAll: nothing, answer: nothing });
export const useInbox = () => useContext(InboxContext);

export function InboxProvider({ children }) {
  const [items, setItems] = useState(null);
  const [ready, setReady] = useState(true);
  const [error, setError] = useState("");
  const changes = useRef(0); // a list asked for before a change would undo it on screen, so it is dropped

  // background: the quiet look below, which must not put the "server unreachable" page over someone's work.
  const refresh = useCallback(async ({ background = false } = {}) => {
    const at = changes.current;
    try {
      const r = await notifyAPI.getInbox({ background });
      if (at !== changes.current) return;
      setItems(r.items || []);
      setReady(r.ready !== false);
      setError("");
    } catch (e) {
      setError(e.message || "Could not load your notifications.");
    }
  }, []);

  // On opening the app, on coming back to it, and every few minutes while it is on screen.
  useEffect(() => {
    const look = () => { if (document.visibilityState === "visible") refresh({ background: true }); };
    look();
    const timer = setInterval(look, EVERY_MS);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [refresh]);

  // Shown at once; if the server could not save it, the real list comes back and the page is told why.
  const change = useCallback(async (next, save) => {
    changes.current += 1;
    setItems((list) => next(list || []));
    try {
      await save();
      changes.current += 1; // also drops a list that was asked for while this was being saved
    } catch (e) {
      changes.current += 1;
      await refresh();
      throw e;
    }
  }, [refresh]);

  const setRead = useCallback((id, read) => change((l) => withRead(l, id, read), () => notifyAPI.setRead(id, read)), [change]);
  const readAll = useCallback(() => change(withAllRead, () => notifyAPI.readAll()), [change]);
  // An answer also changes attendance or a deadline, so it is shown only once it is really saved.
  const answer = useCallback(async (id, a) => {
    await notifyAPI.answerInbox(id, a.action);
    changes.current += 1;
    setItems((l) => withAnswer(l || [], id, a));
  }, []);

  const value = useMemo(
    () => ({ items, ready, error, unread: unreadCount(items || []), refresh, setRead, readAll, answer }),
    [items, ready, error, refresh, setRead, readAll, answer]
  );
  return <InboxContext.Provider value={value}>{children}</InboxContext.Provider>;
}

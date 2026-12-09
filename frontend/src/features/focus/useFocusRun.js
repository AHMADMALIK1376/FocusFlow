import { useState, useEffect } from "react";
import { focusAPI } from "../../services/api";
import { buildSession } from "./focusStats";

// The focus run around the global clock: what it is for, when it started, how long it is, and saving it
// when it ends. AppContext holds it with the clock, so leaving Deep Flow mid-session loses nothing and a run
// that reaches zero while the student is on another page is still saved.
export function useFocusRun({ hours, minutes, seconds, isActive, setIsActive, setHours, setMinutes, setSeconds }) {
  const [focusTask, setFocusTask] = useState("");
  const [focusStart, setFocusStart] = useState(null); // Date the run started; null when no run is under way
  const [focusTotal, setFocusTotal] = useState(25 * 60); // its length in seconds
  const [savedFocus, setSavedFocus] = useState(null); // the last session saved (Deep Flow adds it to its list)

  // complete: true when the clock reached zero, false when the student stopped early.
  // Resolves to the saved session, or null when the save failed.
  const endFocusSession = async (complete) => {
    const remaining = hours * 3600 + minutes * 60 + seconds;
    const data = buildSession({ task: focusTask, start: focusStart, total: focusTotal, remaining, complete });
    setIsActive(false);
    setHours(0); setMinutes(0); setSeconds(0);
    setFocusTask(""); setFocusStart(null);
    try {
      const res = await focusAPI.createSession(data);
      const saved = { id: res?.sessionId || `local-${Date.now()}`, ...data };
      setSavedFocus(saved);
      return saved;
    } catch (err) {
      console.error("Failed to save session:", err);
      return null;
    }
  };

  // A run that reaches zero is finished and saved, whichever page is open.
  useEffect(() => {
    if (isActive && focusStart && hours === 0 && minutes === 0 && seconds === 0) endFocusSession(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, focusStart, hours, minutes, seconds]);

  return { focusTask, setFocusTask, focusStart, setFocusStart, focusTotal, setFocusTotal, savedFocus, endFocusSession };
}

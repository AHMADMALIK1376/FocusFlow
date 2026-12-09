// src/Pages/FocusModePage.js — Deep Flow (design: docs/superpowers/specs/2026-12-10-deep-flow-folders.md)
import React, { useState, useEffect, useCallback, useRef } from "react";
import { Clock, Zap, Timer, Hourglass, CalendarDays, Flame, CircleCheck, RotateCcw } from "lucide-react";
import { LoadingSpinner } from "../components/common/LoadingSpinner";
import { useApp } from "../components/context/AppContext";
import { usePreferences } from "../preferences/usePreferences";
import { focusAPI, subjectAPI, getToken } from "../services/api";
import { DeleteButton, cx } from "../components/ui";
import { Folder, toneOf } from "../components/dashboard/folder/Folder";
import DialTimer from "../components/dashboard/DialTimer";
import {
  isCompleted, durationShort, focusStats, lastSevenDays, groupByDay, sessionProgress, GOAL_CHOICES, PRESETS,
} from "../features/focus/focusStats";

const timeOf = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "");
const goalLabel = (min) => durationShort(min * 60);
// The timer folder: a coral back panel and a near-white pocket, so the dial and the chips read clearly on it.
const TIMER_COLORS = {
  back: 'color-mix(in srgb, rgb(var(--brand)) 30%, rgb(var(--surface)))',
  front: 'color-mix(in srgb, rgb(var(--brand)) 5%, rgb(var(--surface)))',
};

// One number in a small folder.
function StatFolder({ testId, tone, icon, label, value, sub }) {
  return (
    <Folder size="sm" testId={testId} tone={tone} icon={icon} label={label} className="min-w-0" pocketClassName="!px-3.5 !py-3">
      <p className="text-2xl font-black leading-tight truncate" style={{ color: toneOf(tone).accent }}>{value}</p>
      <p className="mt-0.5 text-xs font-bold truncate opacity-80">{sub}</p>
    </Folder>
  );
}

// The daily-goal pill: shows today against the goal; tap it to pick another goal.
function GoalPill({ todaySeconds, goalMinutes, onPick }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="true"
        className="inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-2 text-xs font-black text-ink shadow-neu-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
        <Zap size={14} className="text-brand" aria-hidden="true" />
        Daily goal · {durationShort(todaySeconds)} of {goalLabel(goalMinutes)}
      </button>
      {open && (
        <div role="menu" aria-label="Daily focus goal" className="absolute right-0 z-20 mt-2 w-44 rounded-token-md bg-surface p-1.5 shadow-neu">
          {GOAL_CHOICES.map((m) => (
            <button key={m} type="button" role="menuitemradio" aria-checked={m === goalMinutes}
              onClick={() => { onPick(m); setOpen(false); }}
              className={cx("w-full rounded-xl px-3 py-2 text-left text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                m === goalMinutes ? "bg-[rgb(var(--brand)/0.14)] text-brand-ink" : "text-ink hover:bg-surface-2")}>
              {goalLabel(m)} a day
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// The last 7 days as bars, today in coral, with a dashed line at the daily goal.
function WeekCard({ days, goalMinutes }) {
  const goal = goalMinutes * 60;
  const max = Math.max(goal * 1.25, ...days.map((d) => d.seconds), 1);
  const BAR = 110;
  return (
    <section data-testid="week-card" className="rounded-token-lg bg-surface shadow-neu p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-base font-black text-ink">Last 7 days</h2>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-muted">
          <span className="w-4 border-t-2 border-dashed border-[rgb(var(--brand)/0.55)]" aria-hidden="true" />{goalLabel(goalMinutes)} daily goal
        </span>
      </div>
      <div className="relative" style={{ height: BAR + 40 }}>
        <div aria-hidden="true" className="absolute inset-x-0 border-t-2 border-dashed border-[rgb(var(--brand)/0.45)]" style={{ bottom: 22 + (goal / max) * BAR }} />
        <ol className="relative flex h-full items-end gap-2 sm:gap-3">
          {days.map((d) => (
            <li key={d.key} className="flex-1 min-w-0 flex flex-col items-center justify-end gap-1.5 h-full" title={`${d.label}: ${durationShort(d.seconds)}`}>
              <span className={cx("text-[10px] font-black truncate", d.isToday ? "text-brand-ink" : "text-muted")}>{d.seconds ? durationShort(d.seconds) : "—"}</span>
              <span data-testid="week-bar"
                className={cx("w-full max-w-[34px] rounded-[10px_10px_6px_6px]", d.isToday ? "bg-brand" : d.seconds ? "bg-[rgb(var(--brand)/0.45)]" : "bg-surface-2")}
                style={{ height: d.seconds ? Math.max(6, (d.seconds / max) * BAR) : 4 }} />
              <span className={cx("text-[11px] font-black", d.isToday ? "text-ink" : "text-muted")}>{d.label}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default function FocusModePage() {
  const { hours, setHours, minutes, setMinutes, seconds, setSeconds, isActive, setIsActive } = useApp();
  const { focusGoalMinutes, setFocusGoal } = usePreferences();
  const [activity, setActivity] = useState("");
  const [hint, setHint] = useState("");
  const [startTime, setStartTime] = useState(null);
  const totalDurationRef = useRef(25 * 60);
  const timerCardRef = useRef(null);
  const taskRef = useRef(null);
  // Sessions as the API returns them (activityName, startTime, endTime, ...seconds, status).
  const [history, setHistory] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!getToken()) return;
        const [sessions, subs] = await Promise.allSettled([focusAPI.getSessions(), subjectAPI.getAll()]);
        if (!alive) return;
        if (sessions.status === "fulfilled" && Array.isArray(sessions.value)) setHistory(sessions.value);
        if (subs.status === "fulfilled" && Array.isArray(subs.value)) setSubjects(subs.value.map((s) => s.name).filter(Boolean).slice(0, 6));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const processSessionEnd = useCallback(async (isComplete) => {
    const endTime = new Date();
    const currentRemaining = (hours * 3600) + (minutes * 60) + seconds;
    const dur = totalDurationRef.current;
    const sessionData = {
      activityName: activity || "Unnamed Session",
      durationSetSeconds: dur,
      actualDoneSeconds: isComplete ? dur : dur - currentRemaining,
      startTime: startTime?.toISOString(),
      endTime: endTime.toISOString(),
      status: isComplete ? "Completed" : "Stopped Early",
      remainingSeconds: isComplete ? 0 : currentRemaining,
    };
    try {
      const res = await focusAPI.createSession(sessionData);
      setHistory((prev) => [{ id: res?.sessionId || Date.now(), ...sessionData }, ...prev]);
    } catch (error) {
      console.error("Failed to save session:", error);
      setHint("That session could not be saved. Check your connection.");
    }
    setIsActive(false);
    setHours(0);
    setMinutes(0);
    setSeconds(0);
    setActivity("");
    setStartTime(null);
  }, [activity, hours, minutes, seconds, startTime, setHours, setMinutes, setSeconds, setIsActive]);

  useEffect(() => {
    if (isActive && hours === 0 && minutes === 0 && seconds === 0) {
      processSessionEnd(true);
    }
  }, [hours, minutes, seconds, isActive, processSessionEnd]);

  const handleStart = () => {
    if (!activity.trim()) { setHint("Name what you are focusing on first."); taskRef.current?.focus(); return; }
    const total = (hours * 3600) + (minutes * 60) + seconds;
    if (total === 0) { setHint("Set a time first."); return; }
    setHint("");
    if (!startTime) {
      setStartTime(new Date());
      totalDurationRef.current = total;
    }
    setIsActive(true);
  };

  const handlePlayPause = () => {
    if (isActive) setIsActive(false); // pause
    else handleStart(); // start (or resume if startTime set)
  };

  const handleDialReset = () => {
    if (isActive || startTime) {
      processSessionEnd(false); // stop early & save
    } else {
      setHours(0); setMinutes(25); setSeconds(0);
      totalDurationRef.current = 25 * 60;
    }
  };

  const editable = !isActive && !startTime;
  const setPreset = (min) => {
    if (!editable) return;
    setHours(Math.floor(min / 60)); setMinutes(min % 60); setSeconds(0);
    totalDurationRef.current = min * 60;
  };

  const handleRepeat = (item) => {
    const full = Number(item.durationSetSeconds) || 0;
    setIsActive(false);
    setHours(Math.floor(full / 3600));
    setMinutes(Math.floor((full % 3600) / 60));
    setSeconds(full % 60);
    setActivity(item.activityName || "");
    totalDurationRef.current = full;
    setStartTime(null);
    setHistory((prev) => prev.filter((h) => h.id !== item.id));
    timerCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleDeleteSession = async (id) => {
    try {
      await focusAPI.deleteSession(id);
      setHistory((prev) => prev.filter((h) => h.id !== id));
    } catch (error) {
      console.error("Failed to delete session:", error);
    }
  };

  const clearHistory = async () => {
    if (!window.confirm("Are you sure you want to delete all history?")) return;
    try {
      await focusAPI.deleteAll();
      setHistory([]);
    } catch (error) {
      console.error("Failed to clear history:", error);
      setHint("History could not be cleared. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center px-5 pt-20 pb-10 max-w-[1200px] mx-auto min-h-screen justify-center">
        <LoadingSpinner message="Loading deep work…" />
      </div>
    );
  }

  const stats = focusStats(history);
  const week = lastSevenDays(history);
  const groups = groupByDay(history);
  const total = hours * 3600 + minutes * 60 + seconds;
  const state = isActive ? "Running" : startTime ? "Paused" : "Ready";

  return (
    <div className="w-full px-3 sm:px-5 md:px-6 pt-5 pb-10 animate-[fadeInUp_0.6s_ease]">
      <header className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="text-3xl font-black text-ink leading-tight">Deep <span className="text-brand">Flow</span></h1>
          <p className="mt-1 text-sm font-semibold text-muted">One task, one clock. Every session you finish builds your roadmap.</p>
        </div>
        <GoalPill todaySeconds={stats.todaySeconds} goalMinutes={focusGoalMinutes} onPick={setFocusGoal} />
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:grid-cols-[28rem_minmax(0,1fr)] gap-5 items-start">
        {/* The timer: a big coral folder */}
        <div ref={timerCardRef} className="min-w-0">
          <Folder size="lg" testId="timer-folder" tone="coral" colors={TIMER_COLORS} icon={<Hourglass size={14} strokeWidth={2.2} />} label="Focus session"
            badge={<span data-testid="timer-state" className={cx("shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-black",
              state === "Running" ? "bg-[rgb(var(--success)/0.16)] text-success-ink" : state === "Paused" ? "bg-[rgb(var(--warn)/0.18)] text-warn-ink" : "bg-surface-2 text-muted-ink")}>{state}</span>}
            pocketClassName="!px-4 sm:!px-5 !py-5 flex flex-col items-center" >
            <input
              ref={taskRef}
              type="text"
              aria-label="What are you focusing on?"
              className="w-full rounded-2xl bg-surface-2 px-4 py-3 text-sm font-black text-ink placeholder:text-muted placeholder:font-semibold outline-none focus:ring-2 focus:ring-focus-ring disabled:opacity-70"
              placeholder="What are you focusing on?"
              value={activity}
              onChange={(e) => { setActivity(e.target.value); setHint(""); }}
              disabled={isActive}
            />
            {subjects.length > 0 && (
              <div className="mt-2.5 flex w-full flex-wrap gap-1.5" aria-label="Your subjects">
                {subjects.map((name) => (
                  <button key={name} type="button" disabled={isActive} onClick={() => { setActivity(name); setHint(""); }}
                    aria-pressed={activity === name}
                    className={cx("max-w-full truncate rounded-full px-3 py-1.5 text-[11px] font-black transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                      activity === name ? "bg-brand text-on-brand" : "bg-surface-2 text-muted-ink hover:bg-[rgb(var(--brand)/0.12)]")}>
                    {name}
                  </button>
                ))}
              </div>
            )}
            {hint && <p role="alert" className="mt-2 w-full text-xs font-bold text-focus-ink">{hint}</p>}

            <DialTimer
              className="w-full mt-4"
              hours={hours} minutes={minutes} seconds={seconds}
              setHours={setHours} setMinutes={setMinutes} setSeconds={setSeconds}
              isActive={isActive}
              startTime={startTime}
              editable={editable}
              onPlayPause={handlePlayPause}
              onReset={handleDialReset}
              controls={
                <div className="flex flex-1 justify-center gap-1.5" aria-label="Quick lengths">
                  {PRESETS.map((m) => (
                    <button key={m} type="button" disabled={!editable} onClick={() => setPreset(m)} aria-pressed={editable && total === m * 60}
                      className={cx("rounded-full px-3 py-1.5 text-xs font-black transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                        editable && total === m * 60 ? "bg-[rgb(var(--brand)/0.16)] text-brand-ink shadow-[inset_0_0_0_1.5px_rgb(var(--brand)/0.5)]" : "bg-surface-2 text-muted-ink hover:text-ink")}>
                      {m} min
                    </button>
                  ))}
                </div>
              }
            />
          </Folder>
        </div>

        {/* Right: numbers, the week, the roadmap */}
        <div className="min-w-0 flex flex-col gap-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatFolder testId="stat-today" tone="coral" icon={<Timer size={12} strokeWidth={2.4} />} label="Today"
              value={durationShort(stats.todaySeconds)} sub={`${stats.todayCount} session${stats.todayCount === 1 ? "" : "s"}`} />
            <StatFolder testId="stat-week" tone="info" icon={<CalendarDays size={12} strokeWidth={2.4} />} label="This week"
              value={durationShort(stats.weekSeconds)} sub={`${stats.weekCount} session${stats.weekCount === 1 ? "" : "s"}`} />
            <StatFolder testId="stat-streak" tone="sun" icon={<Flame size={12} strokeWidth={2.4} />} label="Streak"
              value={`${stats.streak} day${stats.streak === 1 ? "" : "s"}`} sub={stats.streak ? "Focused every day" : "Start one today"} />
            <StatFolder testId="stat-finished" tone="sage" icon={<CircleCheck size={12} strokeWidth={2.4} />} label="Finished"
              value={stats.finishedPct != null ? `${stats.finishedPct}%` : "—"} sub={stats.total ? `${stats.completed} of ${stats.total} completed` : "No sessions yet"} />
          </div>

          <WeekCard days={week} goalMinutes={focusGoalMinutes} />

          <section data-testid="roadmap" className="rounded-token-lg bg-surface shadow-neu p-5">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="text-base font-black text-ink">Focus roadmap</h2>
              {history.length > 0 && (
                <button type="button" onClick={clearHistory} className="text-xs font-black text-muted hover:text-focus-ink rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">Clear history</button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="py-8 text-center text-sm font-semibold text-muted">No focus sessions yet. Start one to build your roadmap.</p>
            ) : (
              <div className="max-h-[26rem] overflow-y-auto pr-1 [scrollbar-width:thin]">
                {groups.map((g) => (
                  <div key={g.key}>
                    <p className="mb-2 mt-1 text-[11px] font-black uppercase tracking-[0.07em] text-muted">{g.label}</p>
                    <ol>
                      {g.items.map((item, i) => {
                        const ok = isCompleted(item.status);
                        const goal = Number(item.durationSetSeconds) || 0;
                        return (
                          <li key={item.id} data-testid="roadmap-item" className="flex gap-3">
                            <span className="flex flex-col items-center pt-4 shrink-0" aria-hidden="true">
                              <span className={cx("w-3 h-3 rounded-full bg-surface", ok ? "shadow-[inset_0_0_0_3px_rgb(var(--success))]" : "shadow-[inset_0_0_0_3px_rgb(var(--focus))]")} />
                              {i < g.items.length - 1 && <span className="w-0.5 flex-1 bg-[rgb(var(--ink)/0.08)] mt-1" />}
                            </span>
                            <div className="flex-1 min-w-0 mb-2.5 rounded-2xl bg-surface-2 px-3.5 py-2.5">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-black text-brand-ink whitespace-nowrap">
                                  <Clock size={11} className="inline -mt-0.5 mr-1" aria-hidden="true" />
                                  {[timeOf(item.startTime), timeOf(item.endTime)].filter(Boolean).join(" – ")}
                                </span>
                                <span className={cx("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black", ok ? "bg-[rgb(var(--success)/0.14)] text-success-ink" : "bg-[rgb(var(--focus)/0.12)] text-focus-ink")}>
                                  {ok ? "Completed" : "Stopped early"}
                                </span>
                                <span className="flex-1" />
                                <button type="button" onClick={() => handleRepeat(item)} aria-label={`Run ${item.activityName || "this session"} again`} title="Run again"
                                  className="w-8 h-8 shrink-0 rounded-full bg-surface text-muted hover:text-brand flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
                                  <RotateCcw size={13} aria-hidden="true" />
                                </button>
                                <DeleteButton onClick={() => handleDeleteSession(item.id)} title="Delete session" />
                              </div>
                              <p className="mt-1 text-sm font-black text-ink truncate">{item.activityName || "Unnamed Session"}</p>
                              <div className="mt-1.5 flex items-center gap-2.5">
                                <span className="flex-1 h-1.5 rounded-full bg-[rgb(var(--ink)/0.08)] overflow-hidden">
                                  <span className={cx("block h-full rounded-full", ok ? "bg-success" : "bg-focus")} style={{ width: `${sessionProgress(item)}%` }} />
                                </span>
                                <span className="text-[11px] font-bold text-muted whitespace-nowrap">
                                  {ok ? `${durationShort(goal)} of ${durationShort(goal)}` : `${durationShort(goal)} goal · ${durationShort(item.actualDoneSeconds)}`}
                                </span>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

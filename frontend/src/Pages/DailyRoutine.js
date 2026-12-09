// src/Pages/DailyRoutine.js — Daily Routine (design: docs/superpowers/specs/2026-12-10-routine-folders.md)
import React, { useState, useEffect } from "react";
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { AnimatePresence, motion } from "framer-motion";
import { Plus, Flame, ScanText, TriangleAlert, Sunrise, Pencil, Lock, CalendarDays } from "lucide-react";
import { useApp } from "../components/context/AppContext";
import { routineAPI, getToken } from "../services/api";
import { CardDeleteButton, cx } from "../components/ui";
import { useToast } from "../components/ui/Toast";
import { useSubjects } from "../features/subjects/useSubjects";
import TimetableImportModal from "../features/subjects/TimetableImportModal";
import DonutChart, { daysOfWeek, getFullDayName, isTaskCompleted, isTaskMissed, canTick, getTaskColor, formatTime12h } from "../components/routine/DonutChart";
import { dateOfWeekday, setDoneOn } from "../features/routine/routineDays";
import { unusedColor, nextUp, inLabel } from "../features/routine/routinePlan";
import { Folder } from "../components/dashboard/folder/Folder";
import AddRoutinePopup from "../components/routine/AddRoutinePopup";
import EditRoutinePopup from "../components/routine/EditRoutinePopup";
import DeleteRoutinePopup from "../components/routine/DeleteRoutinePopup";
import { useMaxWidth } from "../components/common/useMaxWidth";

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const WEEKS_TRACKED = 8;
const toISODate = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// Last N calendar dates (oldest → newest) that fall on the given short weekday, ending at today.
const getLastNWeekdayDates = (shortDay, n) => {
  const targetDow = WEEKDAY_INDEX[shortDay];
  const dates = [];
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  while (dates.length < n) {
    if (cursor.getDay() === targetDow) dates.push(new Date(cursor));
    cursor.setDate(cursor.getDate() - 1);
  }
  return dates.reverse();
};

// Consecutive completed weeks, counting back from the most recent.
const computeStreak = (task, weekDates) => {
  let streak = 0;
  for (let i = weekDates.length - 1; i >= 0; i--) {
    if (task.completedDays?.includes(toISODate(weekDates[i]))) streak++;
    else break;
  }
  return streak;
};

export default function DailyRoutine() {
  const { setTimetable } = useApp();
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeDay, setActiveDay] = useState(null);
  const narrow = useMaxWidth(639); // the big donut is drawn in pixels, so it is made smaller on a phone
  const [currentDayName, setCurrentDayName] = useState("");
  const [hoveredDay, setHoveredDay] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const { subjects, refresh: refreshSubjects } = useSubjects();
  const { toast } = useToast();
  const [now, setNow] = useState(() => new Date());
  const [showAddModal, setShowAddModal] = useState(false);
  const [addColor, setAddColor] = useState(null);
  const [showEditPopup, setShowEditPopup] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState(null);
  const [showDeletePopup, setShowDeletePopup] = useState(false);
  const [deletingRoutine, setDeletingRoutine] = useState(null);
  const [deletingRoutineDay, setDeletingRoutineDay] = useState(null);

  // Current day, refreshed at midnight
  useEffect(() => {
    const now = new Date();
    const day = now.toLocaleDateString('en-US', { weekday: 'short' });
    setCurrentDayName(day);
    setActiveDay(day);
    const msUntilMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0) - now;
    const timer = setTimeout(() => {
      const newDay = new Date().toLocaleDateString('en-US', { weekday: 'short' });
      setCurrentDayName(newDay);
      setActiveDay(newDay);
    }, msUntilMidnight + 1000);
    return () => clearTimeout(timer);
  }, []);

  // Ticking clock — powers the "now" marker and the Up-Next countdown.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const fetchRoutines = async () => {
      try {
        setLoading(true);
        setError(null);
        const token = getToken();
        if (!token) {
          setLoading(false);
          return;
        }
        const routines = await routineAPI.getAll();
        setSchedule(routines);
        setTimetable(routines);
      } catch (error) {
        console.error('Failed to fetch routines:', error);
        setError(error.message || 'Failed to load routines');
      } finally {
        setLoading(false);
      }
    };
    fetchRoutines();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAddModal = () => {
    setAddColor(unusedColor(schedule));
    setShowAddModal(true);
  };

  // Called by the Add pop-up; it shows the error if this throws.
  const addRoutine = async (data) => {
    const created = await routineAPI.create(data);
    const updated = [...schedule, created.routine].sort((a, b) => a.time.localeCompare(b.time));
    setSchedule(updated);
    setTimetable(updated);
    setShowAddModal(false);
    toast(`${data.activity} added to your routine`, { tone: "success" });
  };

  const toggleComplete = async (routineId, day) => {
    const task = schedule.find(t => t.id === routineId);
    if (task && !canTick(task, day, currentDayName)) return;
    const date = dateOfWeekday(day);
    if (!date) return;
    try {
      // The server toggles that date and says which way it went.
      const res = await routineAPI.complete(routineId, date);
      const done = typeof res?.completed === 'boolean' ? res.completed : !isTaskCompleted(task, day);
      setSchedule(prev => {
        const next = prev.map(t => (t.id === routineId ? setDoneOn(t, date, done) : t));
        setTimetable(next);
        return next;
      });
    } catch (error) {
      console.error('Failed to toggle:', error);
    }
  };

  const handleEditClick = (task) => {
    if (isTaskMissed(task, activeDay, currentDayName)) return;
    setEditingRoutine(task);
    setShowEditPopup(true);
  };

  const openDelete = (task, day) => {
    setDeletingRoutine(task);
    setDeletingRoutineDay(day);
    setShowDeletePopup(true);
  };

  const handleEditSave = async (routineId, updatedData) => {
    try {
      await routineAPI.update(routineId, updatedData);
      const routines = await routineAPI.getAll();
      setSchedule(routines);
      setTimetable(routines);
      setShowEditPopup(false);
      setEditingRoutine(null);
    } catch (error) {
      toast(`Could not save that: ${error.message}`, { tone: "error" });
    }
  };

  const handleDeleteRoutine = async (routineId, mode) => {
    try {
      if (routineId === 'ALL_ROUTINES') {
        await routineAPI.deleteAll();
      } else if (mode === 'all' || mode === 'entireWeek') {
        await routineAPI.delete(routineId);
      } else if (Array.isArray(mode)) {
        const routine = schedule.find(r => r.id === routineId);
        const newDays = routine.repeatOn.filter(d => !mode.includes(d));
        if (newDays.length === 0) {
          await routineAPI.delete(routineId);
        } else {
          await routineAPI.update(routineId, {
            activity: routine.activity,
            time: routine.time,
            repeatOn: newDays,
            dayColors: routine.dayColors
          });
        }
      }
      const routines = await routineAPI.getAll();
      setSchedule(routines);
      setTimetable(routines);
      setShowDeletePopup(false);
      setDeletingRoutine(null);
    } catch (error) {
      toast(`Could not remove that: ${error.message}`, { tone: "error" });
    }
  };

  const getDayTasks = (day) =>
    schedule.filter(task => task.repeatOn?.includes(day)).sort((a, b) => a.time.localeCompare(b.time));

  const dayTasks = schedule.filter(task => task.repeatOn?.includes(activeDay)).sort((a, b) => a.time.localeCompare(b.time));
  const totalTasks = dayTasks.length;
  const sliceAngle = totalTasks > 0 ? 360 / totalTasks : 360;
  const completedCount = dayTasks.filter(t => isTaskCompleted(t, activeDay)).length;
  const missedCount = dayTasks.filter(t => isTaskMissed(t, activeDay, currentDayName)).length;
  const upcomingCount = totalTasks - completedCount - missedCount;

  // Timeline derived state
  const isToday = activeDay === currentDayName;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const taskMinutes = (t) => { const [h, m] = (t.time || "00:00").split(":").map(Number); return h * 60 + m; };
  const nowIndex = isToday ? dayTasks.findIndex(t => taskMinutes(t) > nowMinutes) : -1;

  // Consistency tracker derived state — last 8 occurrences of the active weekday
  const trackerWeeks = activeDay && activeDay !== 'ALL' ? getLastNWeekdayDates(activeDay, WEEKS_TRACKED) : [];

  const next = isToday ? nextUp(dayTasks, nowMinutes) : null;
  const weekCounts = daysOfWeek.map((d) => schedule.filter((t) => t.repeatOn?.includes(d)).length);

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <LoadingSpinner message="Loading your routine…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="bg-focus/10 border border-focus/30 rounded-token-lg p-6 text-center max-w-md">
          <TriangleAlert size={36} strokeWidth={1.75} className="mx-auto mb-3 text-focus" />
          <h2 className="text-xl font-black text-focus mb-2">Error Loading Routines</h2>
          <p className="text-muted mb-4">{error}</p>
          <button onClick={() => window.location.reload()} className="magic-btn">
            Retry
          </button>
        </div>
      </div>
    );
  }

  const pill = "inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-black transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring";
  const tab = (on) => cx("inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-black transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
    on ? "bg-brand text-on-brand shadow-clay-brand" : "bg-surface text-ink shadow-neu-sm hover:-translate-y-0.5");

  return (
    <div className="w-full px-3 sm:px-5 md:px-6 pt-5 pb-10">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-ink leading-tight">Daily <span className="text-brand">Routine</span></h1>
          <p className="mt-1 text-sm font-semibold text-muted">The things you do every week, one day at a time. Tap a slice when it is done.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setImportOpen(true)} className={cx(pill, "bg-surface text-ink shadow-neu-sm")}>
            <ScanText size={15} aria-hidden="true" /> Import timetable
          </button>
          <button type="button" data-routine-home onClick={openAddModal} className={cx(pill, "bg-brand text-on-brand shadow-clay-brand")}>
            <Plus size={15} strokeWidth={2.8} aria-hidden="true" /> Add activity
          </button>
        </div>
      </header>

      <TimetableImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        existing={subjects}
        onImported={async (summary) => { await refreshSubjects(); if (summary) toast(`${summary} — see them on the Subjects page`, { tone: "success" }); }}
      />

      {/* Day tabs */}
      <nav aria-label="Days" className="mb-5 flex flex-wrap gap-2">
        <button type="button" onClick={() => setActiveDay('ALL')} aria-pressed={activeDay === 'ALL'} className={tab(activeDay === 'ALL')}>
          <CalendarDays size={13} aria-hidden="true" /> Whole week
        </button>
        {daysOfWeek.map((day, i) => {
          const on = day === activeDay;
          const today = day === currentDayName;
          return (
            <button key={day} type="button" onClick={() => setActiveDay(day)} aria-pressed={on} aria-label={`${getFullDayName(day)}${today ? ", today" : ""}, ${weekCounts[i]} activities`}
              className={cx(tab(on), !on && today && "ring-2 ring-focus-ring")}>
              {day}
              <span className={cx("rounded-full px-1.5 text-[10px]", on ? "bg-[rgb(var(--on-brand)/0.22)]" : "text-muted")}>{weekCounts[i]}</span>
              {today && <span className="text-[9px] tracking-wider uppercase opacity-90">Today</span>}
            </button>
          );
        })}
      </nav>

      {activeDay === 'ALL' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {daysOfWeek.map((day) => {
            const tasks = getDayTasks(day);
            if (tasks.length === 0) return null;
            const angle = 360 / tasks.length;
            return (
              <div
                key={day}
                role="button"
                tabIndex={0}
                onClick={() => setActiveDay(day)}
                onKeyDown={(e) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setActiveDay(day); } }}
                onMouseEnter={() => setHoveredDay(day)}
                onMouseLeave={() => setHoveredDay((d) => (d === day ? null : d))}
                className="relative group/card bg-surface rounded-token-lg shadow-neu-sm p-4 flex flex-col items-center gap-2 cursor-pointer hover:-translate-y-0.5 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <h2 className="text-sm font-black text-ink">{getFullDayName(day)}{day === currentDayName && <span className="ml-1.5 text-[10px] text-brand-ink uppercase">Today</span>}</h2>
                <div className="pointer-events-none">
                  <DonutChart tasks={tasks} activeDay={day} onToggle={() => {}} sliceAngle={angle} isLocked={false} currentDayName={currentDayName} size={140} showLabels={false} strokeRatio={0.09} />
                </div>
                <p className="text-[11px] font-bold text-muted">{tasks.length} activit{tasks.length === 1 ? "y" : "ies"}</p>
                <CardDeleteButton
                  onClick={(e) => { e.stopPropagation(); openDelete(tasks[0], day); }}
                  ghost
                  className="absolute bottom-2 right-2 opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity"
                />
                <AnimatePresence>
                  {hoveredDay === day && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.15, ease: "easeOut" }}
                      className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30 w-max max-w-[220px] pointer-events-none"
                    >
                      <div className="bg-surface text-ink rounded-token-md shadow-glass px-4 py-3">
                        <p className="text-[10px] font-black uppercase tracking-wider text-muted mb-1.5">{getFullDayName(day)}</p>
                        <ul className="space-y-1">
                          {tasks.map((task) => (
                            <li key={task.id} className="text-xs font-bold flex items-center gap-2 text-ink">
                              <span>{task.activity}</span>
                              <span className="text-muted font-semibold">· {formatTime12h(task.time)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
          {daysOfWeek.every((day) => getDayTasks(day).length === 0) && (
            <p className="text-muted font-bold text-sm py-6 col-span-full">No activities scheduled for any day yet.</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* The day: a big coral folder with its ring */}
          <Folder
            size="lg"
            testId="day-folder"
            tone="coral"
            colors={{ back: "color-mix(in srgb, rgb(var(--brand)) 30%, rgb(var(--surface)))", front: "color-mix(in srgb, rgb(var(--brand)) 5%, rgb(var(--surface)))" }}
            icon={<CalendarDays size={14} strokeWidth={2.2} />}
            label={`${getFullDayName(activeDay)}${isToday ? " · Today" : ""}`}
            badge={<span className="shrink-0 text-[10px] font-black text-muted">{totalTasks} activit{totalTasks === 1 ? "y" : "ies"}</span>}
            className="group/card min-w-0"
            pocketClassName="!px-4 sm:!px-6 !py-5 flex flex-col items-center"
          >
            {dayTasks.length === 0 ? (
              <div className="text-center py-12">
                <Sunrise size={44} strokeWidth={1.75} className="mx-auto mb-4 text-brand" />
                <p className="text-ink font-black text-sm">Nothing on {getFullDayName(activeDay)} yet</p>
                <button type="button" onClick={openAddModal} className={cx(pill, "mt-4 bg-brand text-on-brand shadow-clay-brand")}><Plus size={14} strokeWidth={2.8} /> Add activity</button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap justify-center gap-2" data-testid="day-counts">
                  <span className="rounded-full bg-[rgb(var(--success)/0.14)] px-3 py-1 text-[11px] font-black text-success-ink">{completedCount} done</span>
                  <span className="rounded-full bg-[rgb(var(--focus)/0.12)] px-3 py-1 text-[11px] font-black text-focus-ink">{missedCount} missed</span>
                  <span className="rounded-full bg-surface-2 px-3 py-1 text-[11px] font-black text-muted-ink">{upcomingCount} to go</span>
                </div>
                <div className="my-4">
                  <DonutChart tasks={dayTasks} activeDay={activeDay} onToggle={toggleComplete} sliceAngle={sliceAngle} isLocked={false} currentDayName={currentDayName} size={narrow ? 240 : 290} strokeRatio={0.11} />
                </div>
                <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2" aria-label="Activities">
                  {dayTasks.map((t) => (
                    <li key={t.id} className="inline-flex items-center gap-1.5 text-xs font-black text-ink">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: getTaskColor(t, activeDay, false, currentDayName) }} />{t.activity}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs font-bold text-muted text-center">Tap a slice to tick it off · tap again to undo</p>
                <CardDeleteButton
                  onClick={() => openDelete(dayTasks[0], activeDay)}
                  ghost
                  className="absolute bottom-3 right-3 opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity"
                />
              </>
            )}
          </Folder>

          {dayTasks.length > 0 && (
            <div className="min-w-0 flex flex-col gap-5">
              {/* Timeline */}
              <section data-testid="routine-timeline" className="rounded-token-lg bg-surface shadow-neu p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-black text-ink">{getFullDayName(activeDay)}'s timeline</h2>
                  {next && <span className="text-[11px] font-black text-muted">Next: {next.task.activity} {inLabel(next.minutesUntil)}</span>}
                </div>
                <ol>
                  {dayTasks.map((task, index) => {
                    const completed = isTaskCompleted(task, activeDay);
                    const missed = isTaskMissed(task, activeDay, currentDayName);
                    const color = getTaskColor(task, activeDay, false, currentDayName);
                    const last = index === dayTasks.length - 1;
                    return (
                      <React.Fragment key={task.id}>
                        {index === nowIndex && (
                          <li className="flex items-center gap-2.5 pb-3.5" aria-label="Now">
                            <span className="w-3.5 flex justify-center"><span className="w-3 h-3 rounded-full bg-brand ring-4 ring-[rgb(var(--brand)/0.22)] animate-pulse" /></span>
                            <span className="text-[10px] font-black uppercase tracking-wider text-brand-ink">Now · {formatTime12h(`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`)}</span>
                            <span className="flex-1 h-px bg-[rgb(var(--brand)/0.35)]" />
                          </li>
                        )}
                        <li className="group flex gap-3">
                          <span className="flex flex-col items-center pt-1 shrink-0 w-3.5" aria-hidden="true">
                            <span className="w-3.5 h-3.5 rounded-full ring-[3px] ring-surface" style={{ backgroundColor: color }} />
                            {!last && <span className="w-0.5 flex-1 bg-[rgb(var(--ink)/0.08)] mt-1" />}
                          </span>
                          <div className={cx("flex-1 min-w-0 flex items-center gap-2.5", !last && "pb-3.5")}>
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] font-black text-muted">{formatTime12h(task.time)}</p>
                              <p className={cx("text-sm font-black truncate", missed ? "text-muted line-through" : "text-ink")}>{task.activity}</p>
                            </div>
                            <span className={cx("shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-black",
                              completed ? "bg-[rgb(var(--success)/0.14)] text-success-ink" : missed ? "bg-[rgb(var(--focus)/0.12)] text-focus-ink" : "bg-surface-2 text-muted-ink")}>
                              {completed ? "Done" : missed ? "Missed" : "Upcoming"}
                            </span>
                            {missed ? (
                              <Lock size={13} className="text-focus-ink shrink-0" aria-label="Missed days are locked" />
                            ) : (
                              <button type="button" onClick={() => handleEditClick(task)} aria-label={`Edit ${task.activity}`}
                                className="w-8 h-8 shrink-0 rounded-full bg-surface-2 text-muted hover:text-info-ink flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
                                <Pencil size={13} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </li>
                      </React.Fragment>
                    );
                  })}
                  {isToday && nowIndex === -1 && (
                    <li className="flex items-center gap-2.5 pt-3.5">
                      <span className="w-3.5 flex justify-center"><span className="w-3 h-3 rounded-full bg-brand ring-4 ring-[rgb(var(--brand)/0.22)] animate-pulse" /></span>
                      <span className="text-[10px] font-black uppercase tracking-wider text-brand-ink">Now — the day's done</span>
                    </li>
                  )}
                </ol>
              </section>

              {/* Consistency */}
              <section data-testid="routine-consistency" className="rounded-token-lg bg-surface shadow-neu p-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className="text-base font-black text-ink">Consistency</h2>
                  <span className="text-[11px] font-black text-muted">Last {WEEKS_TRACKED} {getFullDayName(activeDay)}s</span>
                </div>
                <ul>
                  {dayTasks.map((task) => {
                    const streak = computeStreak(task, trackerWeeks);
                    const color = getTaskColor(task, activeDay, false, currentDayName);
                    return (
                      <li key={task.id} className="flex items-center gap-2 sm:gap-3 border-t border-[rgb(var(--ink)/0.06)] py-2.5">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                        <span className="flex-1 min-w-0 sm:flex-none sm:w-28 truncate text-[13px] font-black text-ink">{task.activity}</span>
                        <span className="shrink-0 sm:flex-1 flex gap-[3px] sm:gap-1.5">
                          {trackerWeeks.map((weekDate, i) => {
                            const done = task.completedDays?.includes(toISODate(weekDate));
                            return (
                              <span key={i} className="w-2.5 h-2.5 min-[380px]:w-3.5 min-[380px]:h-3.5 sm:w-4 sm:h-4 rounded-[4px] sm:rounded-[5px]"
                                style={{ backgroundColor: done ? color : 'rgb(var(--ink) / 0.08)' }}
                                title={`${weekDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}${done ? ' · done' : ''}`} />
                            );
                          })}
                        </span>
                        {streak > 0 ? (
                          <span className="flex items-center gap-1 text-[11px] font-black text-focus-ink shrink-0"><Flame size={12} fill="currentColor" aria-hidden="true" /> {streak}w</span>
                        ) : <span className="text-[11px] font-black text-muted shrink-0">—</span>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>
          )}
        </div>
      )}

      <AddRoutinePopup open={showAddModal} onClose={() => setShowAddModal(false)} onAdd={addRoutine} initialColor={addColor} count={schedule.length} />

      {showEditPopup && editingRoutine && (
        <EditRoutinePopup
          routine={editingRoutine}
          onClose={() => { setShowEditPopup(false); setEditingRoutine(null); }}
          onSave={handleEditSave}
          onDelete={() => { const r = editingRoutine; setShowEditPopup(false); setEditingRoutine(null); openDelete(r, activeDay); }}
        />
      )}

      {showDeletePopup && deletingRoutine && (
        <DeleteRoutinePopup
          routine={deletingRoutine}
          allRoutines={deletingRoutineDay && deletingRoutineDay !== 'ALL' ? getDayTasks(deletingRoutineDay) : schedule}
          day={deletingRoutineDay}
          totalCount={schedule.length}
          onClose={() => { setShowDeletePopup(false); setDeletingRoutine(null); setDeletingRoutineDay(null); }}
          onDelete={handleDeleteRoutine}
        />
      )}
    </div>
  );
}

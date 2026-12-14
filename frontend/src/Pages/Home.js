// src/Pages/Home.js — FocusFlow dashboard: folder cards (design: docs/superpowers/specs/2026-12-09-dashboard-folders.md)
import React, { useState, useEffect, Suspense } from "react";
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Pencil, Plus } from "lucide-react";
import { useUser } from "../components/auth/UserContext";
import { useApp } from "../components/context/AppContext";
import { usePreferences } from "../preferences/usePreferences";
import { cx } from "../components/ui";
import { WIDGET_BY_ID } from "../dashboard/registry";
import { gradeAPI, examAPI } from "../services/api";
import AttendanceHeatmap from "../components/dashboard/AttendanceHeatmap";
import MascotFolder from "../components/dashboard/folder/MascotFolder";
import { AttendanceFolder, TodayClassFolder, CgpaFolder } from "../components/dashboard/folder/StatFolders";
import ClassFolderList from "../components/dashboard/folder/ClassFolderList";
import RoutineRing from "../components/dashboard/folder/RoutineRing";
import { NextExamFolder, AssignmentsCard } from "../components/dashboard/folder/RailCards";
import WeekFolder from "../components/dashboard/folder/WeekFolder";
import useLmsAutoSync from "../features/lms/useLmsAutoSync";

// Optional cards the student can switch on (Settings); the board first, as it is wide.
const FEATURE_IDS = ["kanban", "timetrack", "goalsx", "habits", "notes", "finance"];

// ── Inline-editable text ─────────────────────────────────────────────────────
function InlineEdit({ value, onSave, className }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => { setDraft(value); }, [value]);

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => { setEditing(false); const v = draft.trim(); if (v && v !== value) onSave(v); else setDraft(value); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") { setDraft(value); setEditing(false); }
        }}
        className={cx("bg-transparent outline-none border-b-2 border-current/40 min-w-0 max-w-full", className)}
        style={{ font: "inherit", letterSpacing: "inherit", textTransform: "inherit", color: "inherit" }}
      />
    );
  }
  return (
    <span
      onDoubleClick={() => setEditing(true)}
      title="Double-click to edit"
      className={cx("group/edit cursor-text inline-flex items-center gap-1.5", className)}
    >
      {value}
      <Pencil size={12} className="opacity-0 group-hover/edit:opacity-40 transition-opacity shrink-0" />
    </span>
  );
}

// CGPA and exams: each fetch on its own (allSettled), so one failure never blanks the other.
function useGradesAndExams() {
  const [data, setData] = useState({ cgpa: null, exams: [] });
  useEffect(() => {
    let alive = true;
    (async () => {
      const [gpa, exams] = await Promise.allSettled([gradeAPI.getGpa(), examAPI.getAll()]);
      if (!alive) return;
      setData({
        cgpa: gpa.status === "fulfilled" && gpa.value?.cgpa != null ? gpa.value.cgpa : null,
        exams: exams.status === "fulfilled" && Array.isArray(exams.value) ? exams.value : [],
      });
    })();
    return () => { alive = false; };
  }, []);
  return data;
}

export default function Home() {
  useLmsAutoSync(); // refresh from a connected university LMS, at most once per visit
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { userName } = useUser();
  const {
    tasks = [],
    timetable = [],
    todaysClasses = [],
    attendanceSummary,
    loading: contextLoading,
  } = useApp();
  const { profile, activeDashboard, updateActiveDashboard } = usePreferences();
  const { cgpa, exams } = useGradesAndExams();

  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const tmr = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(tmr);
  }, []);

  const displayName = profile?.displayName || userName || "there";
  const workspace = activeDashboard?.name || "My Workspace";
  const greeting = t(now.getHours() < 12 ? "dashboard.goodMorning" : now.getHours() < 18 ? "dashboard.goodAfternoon" : "dashboard.goodEvening");
  const classCount = todaysClasses.length;

  // Editable labels (per dashboard)
  const labels = activeDashboard?.labels || {};
  const lbl = (key, def) => labels[key] || def;
  const setLbl = (key, val) => updateActiveDashboard({ labels: { ...labels, [key]: val } });

  const enabledMap = activeDashboard?.widgets?.enabled || {};
  const enabledFeatures = FEATURE_IDS.filter((id) => enabledMap[id] && WIDGET_BY_ID[id]);

  if (contextLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[60vh]">
        <LoadingSpinner message="Loading your dashboard…" />
      </div>
    );
  }

  return (
    <div className="w-full px-3 sm:px-5 md:px-6 pb-10 pt-6 md:pt-8">
      {/* ── GREETING (the mascot folder sits here when the sidebar is hidden) ── */}
      <header className="flex items-end justify-between gap-4 mb-5 animate-[fadeInUp_0.6s_ease-out]">
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-[0.09em] text-brand-ink mb-1 truncate">{workspace}</p>
          <h1 className="text-2xl sm:text-3xl font-black text-ink leading-tight">
            {greeting}, <span className="text-brand-ink">{displayName}.</span>
          </h1>
          <p className="text-sm text-muted font-semibold mt-1">
            {now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
            {" · "}
            {classCount ? `${classCount} class${classCount === 1 ? "" : "es"} today` : "No classes today"}
          </p>
        </div>
        {/* Smaller on phones: the scale shrinks the picture, the negative margins give the space back */}
        <MascotFolder className="hidden min-[340px]:block lg:hidden max-sm:scale-[0.78] max-sm:origin-bottom-right max-sm:-ml-7 max-sm:-mt-8" />
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Main column: stat folders, heatmap, today's classes */}
        <div className="xl:col-span-8 flex flex-col gap-5 min-w-0">
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 gap-4 items-stretch">
            <AttendanceFolder summary={attendanceSummary} />
            <TodayClassFolder classes={todaysClasses} />
            <div className="flex min-[420px]:col-span-2 md:col-span-1"><CgpaFolder cgpa={cgpa} /></div>
          </div>

          {/* Attendance skyline: the term in 3D, the same towers as the Attendance page */}
          <section className="rounded-token-lg bg-surface shadow-neu p-4 sm:p-5 min-w-0">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-black uppercase tracking-wider text-ink">
                <InlineEdit value={lbl("activity", "Attendance skyline")} onSave={(v) => setLbl("activity", v)} />
              </h3>
            </div>
            <AttendanceHeatmap />
          </section>

          <ClassFolderList classes={todaysClasses} attendance={attendanceSummary} />
        </div>

        {/* Right rail: beside the main column on wide screens, two-up under it on tablets */}
        <div className="xl:col-span-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-5 items-start min-w-0">
          <RoutineRing routines={timetable} />
          <WeekFolder attendanceSummary={attendanceSummary} />
          <div className="md:col-span-2 xl:col-span-1"><AssignmentsCard tasks={tasks} /></div>
          <div className="md:col-span-2 xl:col-span-1"><NextExamFolder exams={exams} /></div>
        </div>

        {/* Optional cards the student switched on, in an even grid; the board takes a full row */}
        {enabledFeatures.length > 0 && (
          <div className="xl:col-span-12 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
            <Suspense fallback={null}>
              {enabledFeatures.map((id) => {
                const W = WIDGET_BY_ID[id]?.component;
                return W ? <div key={id} className={cx("min-w-0", id === "kanban" && "md:col-span-2 xl:col-span-4")}><W /></div> : null;
              })}
            </Suspense>
          </div>
        )}

        {/* Customize — a slim bar under the grid (never an orphan tile) */}
        <button
          onClick={() => navigate("/settings")}
          className="xl:col-span-12 h-14 rounded-token-lg border-2 border-dashed border-[rgb(var(--ink)/0.2)] flex items-center justify-center gap-3 text-muted hover:border-[rgb(var(--brand)/0.6)] hover:text-brand transition-colors"
        >
          <span className="w-8 h-8 rounded-xl bg-surface shadow-neu-sm flex items-center justify-center"><Plus size={16} /></span>
          <span className="text-sm font-bold">Customize features</span>
          <span className="text-[11px] hidden sm:inline">· add or remove dashboard cards</span>
        </button>
      </div>
    </div>
  );
}

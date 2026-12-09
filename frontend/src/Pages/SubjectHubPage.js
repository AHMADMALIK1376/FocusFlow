// src/Pages/SubjectHubPage.js — one subject, everything about it (design: docs/superpowers/specs/2026-12-09-subject-page-folders.md)
import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Clock, GraduationCap, Pencil, Check, AlertTriangle } from "lucide-react";
import { Button, Badge, EmptyState, DeleteButton, cx } from "../components/ui";
import { PageShell, Panel } from "../components/dashboard/DashKit";
import { Folder, CreditDots, toneOf } from "../components/dashboard/folder/Folder";
import { PageLoading } from "../components/common/LoadingSpinner";
import { subjectAPI } from "../services/api";
import { fmt12, fmtRange } from "../features/schedule/todayClasses";
import { useKanban } from "../features/kanban/useKanban";
import { useGrades } from "../features/grades/useGrades";
import { subjectGrade } from "../features/grades/gpa";
import { useExams } from "../features/exams/useExams";
import { useDecks } from "../features/flashcards/useFlashcards";
import { useSubjectAttendance } from "../features/subjects/useSubjectAttendance";
import { nextClass, nextClassLabel, nextClassDate, attendanceState, weekSlots, durationLabel, subjectFolderColors } from "../features/subjects/subjectHub";
import { creditDots, upcomingExams, daysLeftLabel } from "../features/dashboard/folderData";
import { assignmentStats } from "../components/subjects/AssignmentProgress";
import GradesPanel from "../components/subjects/GradesPanel";
import ExamsPanel from "../components/subjects/ExamsPanel";
import FlashcardsPanel from "../components/subjects/FlashcardsPanel";
import AttendancePanel from "../components/subjects/AttendancePanel";
import AssignmentsPanel from "../components/subjects/AssignmentsPanel";

const DAY_ORDER = { Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6, Sunday: 7 };
const HOVER_ONLY = "opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity";
const Pill = ({ children, className }) => (
  <span className={cx("inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-black", className)}>{children}</span>
);

// One number in a small folder, for the at-a-glance row.
function StatFolder({ testId, tone, label, value, sub }) {
  const t = toneOf(tone);
  return (
    <Folder size="sm" testId={testId} tone={tone} label={label} className="min-w-0" pocketClassName="!px-3.5 !py-3">
      <p className="text-[26px] font-black leading-tight truncate" style={{ color: t.accent }}>{value}</p>
      <p className="mt-0.5 text-xs font-bold truncate opacity-80">{sub}</p>
    </Folder>
  );
}

// The week, Monday to Saturday, with this subject's slots (the next class's day outlined), then each slot in full.
function ScheduleCard({ schedule, next, colour }) {
  const week = weekSlots(schedule);
  return (
    <section data-testid="schedule-card" className="rounded-token-lg bg-surface shadow-neu p-5">
      <h2 className="text-base font-black text-ink mb-3.5">Class schedule</h2>
      {schedule.length === 0 ? (
        <EmptyState compact icon={Clock} title="No class times set" description="Add times with the pencil above." />
      ) : (
        <>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${week.length}, minmax(0, 1fr))` }}>
            {week.map(({ day, slots }) => {
              const isNext = next && next.day === day;
              return (
                <div key={day} className="text-center min-w-0">
                  <p className={cx("text-[11px] font-black mb-1.5", slots.length ? "text-ink" : "text-muted")}>{day.slice(0, 3)}</p>
                  <div
                    data-testid={slots.length ? "schedule-day-on" : undefined}
                    className={cx("h-[58px] rounded-xl flex flex-col items-center justify-center px-0.5", !slots.length && "bg-surface-2")}
                    style={slots.length ? { background: colour.front, boxShadow: `inset 0 0 0 ${isNext ? 2 : 1.5}px ${isNext ? colour.mark : colour.back}` } : undefined}
                  >
                    {slots.slice(0, 1).map((s) => (
                      <React.Fragment key={s.id || s.start}>
                        <span className="text-[11px] font-black text-ink leading-tight">{fmt12(s.start).replace(/ (AM|PM)$/, "")}</span>
                        {s.room && <span className="text-[10px] font-bold text-muted leading-tight truncate max-w-full">{s.room}</span>}
                      </React.Fragment>
                    ))}
                    {slots.length > 1 && <span className="text-[9px] font-black text-muted">+{slots.length - 1} more</span>}
                  </div>
                </div>
              );
            })}
          </div>
          <ul className="mt-3 space-y-2">
            {schedule.map((s) => (
              <li key={s.id || `${s.day}-${s.start}`} className="flex items-center gap-2.5 rounded-[14px] bg-surface-2 px-3 py-2.5">
                <span className="w-[34px] h-[34px] rounded-[11px] bg-surface flex items-center justify-center shrink-0" style={{ color: colour.mark }}><Clock size={16} aria-hidden="true" /></span>
                <div className="min-w-0">
                  <p className="text-[13px] font-black text-ink truncate">{s.day} · {fmtRange(s.start, s.end) || "time not set"}</p>
                  <p className="text-[11px] font-bold text-muted truncate">{[s.room && `Room ${s.room}`, durationLabel(s.start, s.end)].filter(Boolean).join(" · ") || "No room saved"}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export default function SubjectHubPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [subject, setSubject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Each section's data lives here, so the at-a-glance folders and the sections read the same numbers.
  const attendance = useSubjectAttendance(id);
  const kanban = useKanban(id);
  const gradesData = useGrades(id);
  const examsData = useExams(id);
  const decksData = useDecks(id);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSubject(await subjectAPI.get(id));
      setError(null);
    } catch (e) {
      setError(e.message || "Failed to load subject");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  function onEdit() {
    navigate(`/subjects?edit=${encodeURIComponent(id)}`);
  }

  async function onDelete() {
    if (!subject || !window.confirm(`Delete "${subject.name}"?`)) return;
    await subjectAPI.remove(id);
    navigate("/subjects");
  }

  const back = (
    <button onClick={() => navigate("/subjects")} className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-brand mb-4 transition-colors">
      <ArrowLeft size={16} /> Subjects
    </button>
  );

  if (loading || error || !subject) {
    return (
      <PageShell>
        {back}
        {loading ? (
          <PageLoading message="Loading subject…" />
        ) : error ? (
          <Panel><div className="py-8 text-center"><p className="text-focus text-sm mb-3">{error}</p><Button variant="soft" onClick={load}>Retry</Button></div></Panel>
        ) : (
          <Panel><EmptyState icon={GraduationCap} title="Subject not found" description="It may have been deleted." /></Panel>
        )}
      </PageShell>
    );
  }

  const schedule = (subject.schedule || []).slice().sort(
    (a, b) => (DAY_ORDER[a.day] || 9) - (DAY_ORDER[b.day] || 9) || String(a.start).localeCompare(String(b.start))
  );
  const colour = subjectFolderColors(subject.color);
  const next = nextClass(schedule);
  const s = attendance.summary;
  const counted = (s.present || 0) + (s.absent || 0) + (s.late || 0);
  const state = attendanceState(s.percentage);
  const a = assignmentStats(kanban.state.cards);
  const g = subjectGrade(gradesData.grades);
  const [exam] = upcomingExams(examsData.exams, new Date(), 1);
  const credits = Number(subject.creditHours) || 0;

  return (
    <PageShell>
      {back}

      {/* The subject itself: a big folder in its own colour */}
      <Folder
        size="lg"
        testId="subject-header"
        tone="coral"
        colors={{ back: colour.back, front: colour.front }}
        icon={<GraduationCap size={14} strokeWidth={2.2} />}
        label={<span className="inline-flex items-center gap-2 align-middle">{subject.code || "Subject"}<CreditDots count={creditDots(credits)} color={colour.mark} /></span>}
        badge={<span className="shrink-0 text-[10px] font-black text-muted truncate max-w-[45%]">{[subject.term, `${credits} credit hour${credits === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</span>}
        pocketClassName="!px-5 sm:!px-6 !py-5"
      >
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl sm:text-[28px] font-black text-ink tracking-tight leading-tight break-words" title={subject.name}>{subject.name}</h1>
            <p className="mt-1.5 text-[13px] font-bold text-muted">{[subject.instructor || "Teacher not set", `${credits} credit hour${credits === 1 ? "" : "s"}`].join(" · ")}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              {next && (
                <Pill className="text-ink">
                  <Clock size={13} style={{ color: colour.mark }} aria-hidden="true" />
                  Next class {nextClassLabel(next)} · {fmt12(next.start)}{next.room ? ` · ${next.room}` : ""}
                </Pill>
              )}
              {state === "ok" && <Pill className="text-success-ink"><Check size={13} strokeWidth={2.6} aria-hidden="true" /> On track</Pill>}
              {state === "risk" && <Pill className="text-focus-ink"><AlertTriangle size={13} aria-hidden="true" /> Attendance at risk</Pill>}
              {subject.targetGrade && <Badge tone="success">Target {subject.targetGrade}</Badge>}
            </div>
          </div>
          <div data-testid="subject-actions" className={`flex items-center gap-2 shrink-0 ${HOVER_ONLY}`}>
            <button type="button" onClick={onEdit} aria-label="Edit subject" title="Edit subject" className="w-9 h-9 rounded-full bg-surface text-muted hover:text-brand shadow-neu-sm flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
              <Pencil size={15} aria-hidden="true" />
            </button>
            <DeleteButton onClick={onDelete} title="Delete subject" />
          </div>
        </div>
      </Folder>

      {/* At a glance: four small folders */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mt-5">
        <StatFolder testId="stat-attendance" tone={state === "risk" ? "danger" : "sage"} label="Attendance"
          value={s.percentage != null ? `${s.percentage}%` : "—"}
          sub={counted ? `${(s.present || 0) + (s.late || 0)} of ${counted} classes` : "Not marked yet"} />
        <StatFolder testId="stat-assignments" tone="coral" label="Assignments"
          value={a.total ? `${a.done}/${a.total}` : "—"}
          sub={!a.total ? "None yet" : a.overdue ? `${a.overdue} overdue` : a.done === a.total ? "All submitted" : `${a.total - a.done} to go`} />
        <StatFolder testId="stat-grade" tone="sun" label="Grade"
          value={g ? g.letter : "—"} sub={g ? `${g.percent}% so far` : "No scores yet"} />
        <StatFolder testId="stat-exam" tone="info" label="Next exam"
          value={exam ? daysLeftLabel(exam.daysLeft) : "None"} sub={exam ? exam.title : "Nothing coming up"} />
      </div>

      {/* Two columns on a laptop, one on a phone */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-[18px] items-start mt-5">
        <div className="min-w-0 flex flex-col gap-[18px]">
          <AttendancePanel attendance={attendance} nextDate={nextClassDate(next)} />
          <AssignmentsPanel subjectId={id} kanban={kanban} />
        </div>
        <div className="min-w-0 flex flex-col gap-[18px]">
          <ScheduleCard schedule={schedule} next={next} colour={colour} />
          <GradesPanel subjectId={id} gradesData={gradesData} />
          <ExamsPanel subjectId={id} examsData={examsData} />
          <FlashcardsPanel subjectId={id} decksData={decksData} />
        </div>
      </div>
    </PageShell>
  );
}

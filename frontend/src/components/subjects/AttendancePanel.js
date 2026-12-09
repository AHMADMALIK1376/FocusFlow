import React, { useState } from "react";
import { Check, X, Clock, Minus, UserCheck } from "lucide-react";
import { Input, Badge, EmptyState, DeleteButton, cx } from "../ui";
import { PanelLoading, useFirstLoad } from "../common/LoadingSpinner";
import { attendanceBeads, localToday, shortDate, AT_RISK_BELOW } from "../../features/subjects/subjectHub";

// Cancelled: the class never happened. Like Excused it sits outside the percentage, so it
// is shown in the quiet colour rather than the red one a miss gets.
const STATUS_LABEL = { Cancelled: "Not held" };
const STATUS_TEXT = { Present: "text-success-ink", Absent: "text-focus-ink", Late: "text-warn-ink" };
const BEAD = { Present: "bg-success", Absent: "bg-focus", Late: "bg-warn", Excused: "bg-[rgb(var(--shade))]", Cancelled: "bg-[rgb(var(--shade))]" };
const BUTTONS = [
  { status: "Present", label: "Present", icon: Check, cls: "text-success-ink hover:bg-success hover:text-on-success" },
  { status: "Absent", label: "Absent", icon: X, cls: "text-focus-ink hover:bg-focus hover:text-on-focus" },
  { status: "Late", label: "Late", icon: Clock, cls: "text-warn-ink hover:bg-warn hover:text-on-warn" },
  { status: "Cancelled", label: "Not held", icon: Minus, cls: "text-muted-ink hover:bg-[rgb(var(--shade))]", title: "The class did not happen — not counted as a miss" },
];
const SHOWN = 4; // records shown before "Show all"

const Label = ({ children }) => <p className="text-[11px] font-black uppercase tracking-[0.07em] text-muted">{children}</p>;

// Attendance for one subject. The page owns the data (useSubjectAttendance) so the header shows the same numbers.
// `nextDate` ("YYYY-MM-DD"), when known, adds an outlined bead for the next class.
export default function AttendancePanel({ attendance, nextDate }) {
  const { records, summary: s, loading, mark, remove } = attendance;
  const firstLoad = useFirstLoad(loading);
  const [date, setDate] = useState(localToday);
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const [error, setError] = useState("");
  const pct = s.percentage;
  const beads = attendanceBeads(records);
  const recent = [...records].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const shown = all ? recent : recent.slice(0, SHOWN);
  const hasNext = Boolean(nextDate) && !records.some((r) => r.date === nextDate);

  async function onMark(status) {
    setBusy(true);
    setError("");
    try { await mark(date, status); } catch { setError("Could not save that. Check your connection and try again."); } finally { setBusy(false); }
  }
  // A record is the student's own history: ask first, so a stray tap cannot wipe it.
  async function onRemove(r) {
    if (!window.confirm(`Remove the ${shortDate(r.date)} record?`)) return;
    setError("");
    try { await remove(r.id); } catch { setError("Could not remove that record. Try again."); }
  }

  return (
    <section data-testid="attendance-card" className="rounded-token-lg bg-surface shadow-neu p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <h2 className="text-base font-black text-ink">Attendance</h2>
        {pct != null ? (
          <Badge tone={pct >= AT_RISK_BELOW ? "success" : "focus"}>{pct}% · {s.present} present · {s.absent} absent · {s.late} late</Badge>
        ) : <Badge tone="muted">Not marked yet</Badge>}
      </div>

      {/* Mark a class: the date and the four answers, in one row */}
      <div className="flex flex-wrap items-center gap-2 rounded-[18px] bg-surface-2 p-2">
        <Input type="date" aria-label="Class date" value={date} onChange={(e) => setDate(e.target.value)} className="!py-2 !px-3 text-sm !w-auto !rounded-xl !shadow-none" />
        <div className="flex-1 grid grid-cols-2 min-[460px]:grid-cols-4 gap-2 min-w-[12rem]">
          {BUTTONS.map(({ status, label, icon: Icon, cls, title }) => (
            <button key={status} type="button" disabled={busy} onClick={() => onMark(status)} title={title}
              className={cx("flex items-center justify-center gap-1.5 rounded-xl bg-surface py-2 text-[13px] font-black transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring", cls)}>
              <Icon size={14} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
      </div>

      {error && <p role="alert" className="mt-2 text-xs font-bold text-focus-ink">{error}</p>}

      {firstLoad ? (
        <PanelLoading message="Loading attendance…" />
      ) : records.length === 0 ? (
        <div className="mt-3"><EmptyState compact icon={UserCheck} title="No attendance yet" description="Mark a class above" /></div>
      ) : (
        <>
          {/* One bead per class, oldest first; the next class is outlined */}
          <div className="mt-4 mb-2"><Label>Recent classes · one bead per class</Label></div>
          <div className="flex flex-wrap gap-[7px]" data-testid="attendance-beads">
            {beads.map((b) => (
              <span key={b.id || b.date} title={`${shortDate(b.date)} · ${STATUS_LABEL[b.status] || b.status}`}
                className={cx("w-[22px] h-[22px] rounded-full", BEAD[b.status] || "bg-[rgb(var(--shade))]")} />
            ))}
            {hasNext && (
              <span data-testid="next-bead" title={`${shortDate(nextDate)} · next class`}
                className="w-[22px] h-[22px] rounded-full bg-surface shadow-[inset_0_0_0_2px_rgb(var(--brand))]" />
            )}
          </div>
          <div className="flex flex-wrap gap-x-3.5 gap-y-1 mt-2 text-[11px] font-bold text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-success" />Present</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-focus" />Absent</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-warn" />Late</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[rgb(var(--shade))]" />Not held</span>
            {hasNext && <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-surface shadow-[inset_0_0_0_1.5px_rgb(var(--brand))]" />Next class</span>}
          </div>

          {/* Records as compact chips, two across */}
          <div className="flex items-center justify-between mt-4 mb-2">
            <Label>Recent</Label>
            {recent.length > SHOWN && (
              <button type="button" onClick={() => setAll((v) => !v)} className="text-xs font-black text-brand-ink rounded hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
                {all ? "Show fewer" : `Show all ${recent.length}`}
              </button>
            )}
          </div>
          <ul className={cx("grid grid-cols-1 sm:grid-cols-2 gap-2", all && "max-h-72 overflow-y-auto pr-1")}>
            {shown.map((r) => (
              <li key={r.id} className="group/rec relative flex items-center gap-2.5 rounded-[14px] bg-surface-2 px-3 py-2.5 [@media(hover:none)]:pr-12">
                <span className={cx("w-2 h-2 rounded-full shrink-0", BEAD[r.status] || "bg-[rgb(var(--shade))]")} aria-hidden="true" />
                <span className="flex-1 min-w-0 truncate text-[13px] font-bold text-ink">{shortDate(r.date)}</span>
                <span className={cx("text-[11px] font-black shrink-0 group-hover/rec:invisible group-focus-within/rec:invisible", STATUS_TEXT[r.status] || "text-muted-ink")}>{STATUS_LABEL[r.status] || r.status}</span>
                <span className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover/rec:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
                  <DeleteButton onClick={() => onRemove(r)} title={`Remove ${shortDate(r.date)}`} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

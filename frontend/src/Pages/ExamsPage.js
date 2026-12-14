import React, { useMemo, useState } from "react";
import { Plus, CalendarClock, ScanText, FolderOpen, CalendarDays, AlertTriangle, Sun, CalendarRange, CalendarCheck2, CheckCircle2 } from "lucide-react";
import { Button, Input, Textarea, Select, Field, Modal, EmptyState, useToast } from "../components/ui";
import { PageShell, PageHeader, Panel } from "../components/dashboard/DashKit";
import Folder from "../components/dashboard/folder/Folder";
import ViewSwitch from "../components/subjects/ViewSwitch";
import ExamItem from "../components/exams/ExamItem";
import ExamCalendar from "../components/exams/ExamCalendar";
import NextUpFolder from "../components/exams/NextUpFolder";
import { PageLoading, useFirstLoad } from "../components/common/LoadingSpinner";
import { useExams } from "../features/exams/useExams";
import { useSubjects } from "../features/subjects/useSubjects";
import { groupExams } from "../features/exams/examsLogic";
import DeadlineSkyline from "../components/charts/DeadlineSkyline";
import ScanImportModal from "../features/scanner/ScanImportModal";
import { examsScan } from "../features/scanner/kinds/exams";

const TYPES = ["Exam", "Quiz", "Test", "Presentation", "Viva", "Practical", "Assignment", "Project", "Submission", "Deadline"];
const TIMED = ["Exam", "Quiz", "Test"]; // things you sit → have a length; marks asked afterwards
const EMPTY = { title: "", type: "Exam", subjectId: "", date: "", time: "", duration: "", location: "", notes: "" };
const fieldCls = "!py-2.5 !px-4 text-sm";
// A folder per time bucket: the back takes the bucket's colour, the front stays the plain card colour.
const SECTIONS = [
  { key: "overdue", label: "Overdue", tone: "danger", Icon: AlertTriangle, bar: "--focus-ink" },
  { key: "today", label: "Today", tone: "coral", Icon: Sun, bar: "--brand-ink" },
  { key: "week", label: "This week", tone: "sun", Icon: CalendarRange, bar: "--warn-ink" },
  { key: "later", label: "Later", tone: "info", Icon: CalendarCheck2, bar: "--info-ink" },
];
const PLAIN_FRONT = { front: "rgb(var(--surface))" };
// About five items show in a folder; more scroll inside it (the scroller fades in on hover).
export const LIST_MAX = "26rem";
const VIEWS = [
  { id: "folders", label: "Folders", Icon: FolderOpen },
  { id: "calendar", label: "Calendar", Icon: CalendarDays },
];

function Summary({ upcoming, week, overdue, done }) {
  const Stat = ({ label, value, unit, tone }) => (
    <div className="min-w-0">
      <p className="text-[10px] font-black uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className="mt-0.5 flex items-baseline gap-1.5"><span className={`text-3xl font-black leading-none tabular-nums ${tone}`}>{value}</span><span className="text-xs font-bold text-ink">{unit}</span></p>
    </div>
  );
  return (
    <section aria-label="Exams in numbers" className="rounded-token-lg bg-surface shadow-neu px-5 py-4 mb-5 grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-x-9 gap-y-4">
      <Stat label="Upcoming" value={upcoming} unit="not done" tone="text-brand-ink" />
      <Stat label="This week" value={week} unit="next 7 days" tone="text-warn-ink" />
      <Stat label="Overdue" value={overdue} unit="past due" tone="text-focus-ink" />
      <Stat label="Done" value={done} unit="completed" tone="text-success-ink" />
    </section>
  );
}

export default function ExamsPage() {
  const { exams, loading, refresh, create, update, toggle, remove } = useExams();
  const firstLoad = useFirstLoad(loading);
  const { subjects } = useSubjects();
  const { toast } = useToast();
  const [scanOpen, setScanOpen] = useState(false);
  const scanCtx = useMemo(() => ({ subjects, exams }), [subjects, exams]);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState("folders");

  const g = groupExams(exams);
  const upcomingCount = g.overdue.length + g.today.length + g.week.length + g.later.length;
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  function openAdd() { setEditId(null); setForm(EMPTY); setOpen(true); }
  function openEdit(x) {
    setEditId(x.id);
    setForm({ title: x.title || "", type: x.type || "Exam", subjectId: x.subjectId || "", date: x.date || "", time: x.time || "", duration: x.duration ?? "", location: x.location || "", notes: x.notes || "" });
    setOpen(true);
  }
  async function save() {
    if (!form.title.trim() || !form.date) return;
    setSaving(true);
    try {
      const payload = {
        subjectId: form.subjectId || null, title: form.title.trim(), type: form.type, date: form.date, time: form.time || null,
        duration: TIMED.includes(form.type) && Number(form.duration) > 0 ? Number(form.duration) : null,
        location: form.location || null, notes: form.notes || null,
      };
      if (editId) await update(editId, payload); else await create(payload);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }
  async function onDelete(x) { if (window.confirm(`Delete "${x.title}"?`)) await remove(x.id); }

  return (
    <PageShell>
      <PageHeader title="Exams & Deadlines" subtitle="Everything with a due date — sorted by what's next.">
        <Button variant="primary" onClick={() => setScanOpen(true)} className="gap-1.5"><ScanText size={16} /> Scan date sheet</Button>
        <Button variant="primary" onClick={openAdd} className="gap-1.5"><Plus size={16} /> Add</Button>
      </PageHeader>

      <Summary upcoming={upcomingCount} week={g.today.length + g.week.length} overdue={g.overdue.length} done={g.done.length} />

      {exams.length > 0 && (
        <section
          className="rounded-token-lg shadow-neu p-4 sm:p-5 mb-5 grid gap-5 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_20rem] items-start"
          style={{ background: "linear-gradient(165deg, color-mix(in srgb, rgb(var(--brand)) 13%, rgb(var(--surface))), rgb(var(--surface)) 65%)" }}
        >
          <div className="min-w-0">
            <h2 className="text-lg font-black text-ink">What's coming up</h2>
            <p className="text-xs text-muted mb-2">A tower per day, a block per exam or deadline in its type's colour. Point at a tower for its day.</p>
            <DeadlineSkyline items={exams} />
          </div>
          <NextUpFolder exams={exams} />
        </section>
      )}

      {firstLoad ? (
        <PageLoading message="Loading exams…" />
      ) : exams.length === 0 ? (
        <Panel><EmptyState icon={CalendarClock} title="Nothing scheduled" description="Add an exam, quiz or deadline to get started" /></Panel>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-black text-ink">{view === "calendar" ? "Date sheet" : "By when"}</h2>
            <ViewSwitch value={view} onChange={setView} options={VIEWS} label="Exams view" />
          </div>
          {view === "calendar" ? (
            <ExamCalendar exams={exams} onEdit={openEdit} />
          ) : (
            <div className="space-y-5">
              <div className="grid gap-5 grid-cols-1 lg:grid-cols-2 items-start">
                {SECTIONS.map((sec) => (g[sec.key].length === 0 ? null : (
                  <Folder
                    key={sec.key}
                    tone={sec.tone}
                    colors={PLAIN_FRONT}
                    icon={<sec.Icon size={13} aria-hidden="true" />}
                    label={`${sec.label.toUpperCase()} · ${g[sec.key].length}`}
                    testId={`section-${sec.key}`}
                    className="min-w-0 hover-scroll-host"
                    style={{ "--scroll-bar": `var(${sec.bar})` }}
                  >
                    <ul className="hover-scroll grid gap-2 overflow-y-auto overscroll-contain pr-2 -mr-2 py-0.5" style={{ maxHeight: LIST_MAX }} aria-label={sec.label}>
                      {g[sec.key].map((x) => <ExamItem key={x.id} x={x} onToggle={toggle} onEdit={openEdit} onDelete={onDelete} />)}
                    </ul>
                  </Folder>
                )))}
              </div>
              {g.done.length > 0 && (
                <Folder
                  tone="sage"
                  colors={PLAIN_FRONT}
                  icon={<CheckCircle2 size={13} aria-hidden="true" />}
                  label={`DONE · ${g.done.length}`}
                  testId="section-done"
                  className="min-w-0 hover-scroll-host"
                  style={{ "--scroll-bar": "var(--success-ink)" }}
                >
                  <ul className="hover-scroll grid gap-2 md:grid-cols-2 overflow-y-auto overscroll-contain pr-2 -mr-2 py-0.5" style={{ maxHeight: LIST_MAX }} aria-label="Done">
                    {g.done.map((x) => <ExamItem key={x.id} x={x} onToggle={toggle} onEdit={openEdit} onDelete={onDelete} />)}
                  </ul>
                </Folder>
              )}
            </div>
          )}
        </>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editId ? "Edit item" : "Add exam or deadline"} showClose noScrollbar className="p-5">
        <div className="space-y-2.5">
          <Field label="Title"><Input value={form.title} onChange={(e) => setF("title", e.target.value)} placeholder="e.g. AI Quiz 1" autoFocus className={fieldCls} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type"><Select value={form.type} onChange={(e) => setF("type", e.target.value)} className={fieldCls}>{TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>
            <Field label="Subject"><Select value={form.subjectId} onChange={(e) => setF("subjectId", e.target.value)} className={fieldCls}><option value="">General</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          </div>
          <div className={`grid gap-3 ${TIMED.includes(form.type) ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"}`}>
            <div className={TIMED.includes(form.type) ? "col-span-2 sm:col-span-1" : ""}><Field label="Date"><Input type="date" value={form.date} onChange={(e) => setF("date", e.target.value)} className={fieldCls} /></Field></div>
            <Field label={TIMED.includes(form.type) ? "Starts" : "Due time"}><Input type="time" value={form.time} onChange={(e) => setF("time", e.target.value)} className={fieldCls} /></Field>
            {TIMED.includes(form.type) && (
              <Field label="Length (min)"><Input type="number" min="1" step="5" value={form.duration} onChange={(e) => setF("duration", e.target.value)} placeholder="60" className={fieldCls} /></Field>
            )}
          </div>
          <Field label="Location"><Input value={form.location} onChange={(e) => setF("location", e.target.value)} placeholder="e.g. Hall A" className={fieldCls} /></Field>
          <Field label="Notes"><Textarea rows={2} value={form.notes} onChange={(e) => setF("notes", e.target.value)} placeholder="Optional" className="!py-2.5 !px-4 text-sm" /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={save} disabled={saving || !form.title.trim() || !form.date}>{saving ? "Saving…" : editId ? "Save" : "Add"}</Button>
          </div>
        </div>
      </Modal>

      <ScanImportModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        kind={examsScan}
        ctx={scanCtx}
        onDone={async (summary) => { await refresh(); if (summary) toast(summary, { tone: "success" }); }}
      />
    </PageShell>
  );
}

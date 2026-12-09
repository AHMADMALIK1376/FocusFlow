import React, { useState } from "react";
import { Plus, CalendarClock } from "lucide-react";
import { Button, Input, Select, Field, Modal, DeleteButton, Badge, Checkbox } from "../ui";
import { Folder } from "../dashboard/folder/Folder";
import { PanelLoading, useFirstLoad } from "../common/LoadingSpinner";
import { countdownLabel } from "../../features/exams/examsLogic";
import { shortDate, localToday } from "../../features/subjects/subjectHub";

const TYPES = ["Exam", "Quiz", "Test", "Assignment", "Project", "Submission", "Deadline"];
const EMPTY = { title: "", type: "Exam", date: "", time: "", location: "" };

// One subject's exams and deadlines, in a folder. The page owns the data (useExams) so the header shows the next one.
export default function ExamsPanel({ subjectId, examsData }) {
  const { exams, loading, create, toggle, remove } = examsData;
  const firstLoad = useFirstLoad(loading);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // What is still to come, soonest first, then anything overdue (most recent first), like the dashboard's next-exam folder.
  const today = localToday();
  const pending = exams.filter((e) => !e.isDone);
  const ahead = pending.filter((e) => String(e.date) >= today).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const overdue = pending.filter((e) => String(e.date) < today).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const items = [...ahead, ...overdue].slice(0, 8);

  async function save() {
    if (!form.title.trim() || !form.date) return;
    setSaving(true);
    try {
      await create({ subjectId, title: form.title.trim(), type: form.type, date: form.date, time: form.time || null, location: form.location || null });
      setOpen(false);
      setForm(EMPTY);
    } finally {
      setSaving(false);
    }
  }
  async function onDelete(x) { if (window.confirm(`Delete "${x.title}"?`)) await remove(x.id); }

  return (
    <Folder
      testId="exams-folder"
      tone="info"
      icon={<CalendarClock size={13} strokeWidth={2.4} />}
      label="Exams & deadlines"
      badge={<button type="button" onClick={() => { setForm(EMPTY); setOpen(true); }} className="flex items-center gap-0.5 -my-1 min-h-6 rounded-full px-2 py-1 text-[10px] font-black text-info-ink hover:bg-[rgb(var(--info)/0.14)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"><Plus size={11} strokeWidth={3} /> Add</button>}
    >
      {firstLoad ? (
        <PanelLoading message="Loading exams…" />
      ) : items.length === 0 ? (
        <div><p className="text-sm font-black text-ink">Nothing upcoming</p><p className="text-xs text-muted mt-0.5">Add an exam, quiz or deadline and it gets a countdown here and on your dashboard.</p></div>
      ) : (
        <ul className="divide-y divide-[rgb(var(--ink)/0.07)] max-h-64 overflow-y-auto pr-1">
          {items.map((x) => (
            <li key={x.id} className="flex items-center gap-3 py-2.5">
              <Checkbox checked={x.isDone} size={20} onChange={() => toggle(x.id)} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-ink text-sm truncate">{x.title}</span>
                  {x.type && <Badge tone="muted">{x.type}</Badge>}
                </div>
                <p className="text-xs text-muted">{shortDate(x.date)}{x.time ? ` · ${x.time}` : ""}{x.location ? ` · ${x.location}` : ""}</p>
              </div>
              <span className="text-xs font-bold text-ink shrink-0">{countdownLabel(x.date)}</span>
              <DeleteButton onClick={() => onDelete(x)} title="Delete" />
            </li>
          ))}
        </ul>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Add exam or deadline">
        <div className="space-y-4">
          <Field label="Title"><Input value={form.title} onChange={(e) => setF("title", e.target.value)} placeholder="e.g. Final Exam" autoFocus /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type"><Select value={form.type} onChange={(e) => setF("type", e.target.value)}>{TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>
            <Field label="Date"><Input type="date" value={form.date} onChange={(e) => setF("date", e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Time"><Input type="time" value={form.time} onChange={(e) => setF("time", e.target.value)} /></Field>
            <Field label="Location"><Input value={form.location} onChange={(e) => setF("location", e.target.value)} placeholder="Hall A" /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={save} disabled={saving || !form.title.trim() || !form.date}>{saving ? "Saving…" : "Add"}</Button>
          </div>
        </div>
      </Modal>
    </Folder>
  );
}

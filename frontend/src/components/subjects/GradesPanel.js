import React, { useState } from "react";
import { Plus, Pencil, Award } from "lucide-react";
import { Button, Input, Select, Field, Modal, DeleteButton, Badge } from "../ui";
import { Folder } from "../dashboard/folder/Folder";
import { PanelLoading, useFirstLoad } from "../common/LoadingSpinner";
import { subjectGrade } from "../../features/grades/gpa";

const CATEGORIES = ["Quiz", "Assignment", "Midterm", "Final", "Project", "Other"];
const EMPTY = { title: "", category: "Quiz", score: "", maxScore: "", weight: "", gradedDate: "" };

// One subject's grades, in a folder. The page owns the data (useGrades) so the header shows the same grade.
export default function GradesPanel({ subjectId, gradesData }) {
  const { grades, loading, create, update, remove } = gradesData;
  const firstLoad = useFirstLoad(loading);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const g = subjectGrade(grades);
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  function openAdd(category) { setEditId(null); setForm(category ? { ...EMPTY, category } : EMPTY); setOpen(true); }
  function openEdit(x) {
    setEditId(x.id);
    setForm({ title: x.title || "", category: x.category || "Other", score: x.score ?? "", maxScore: x.maxScore ?? "", weight: x.weight ?? "", gradedDate: x.gradedDate || "" });
    setOpen(true);
  }
  async function save() {
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        subjectId,
        title: form.title.trim(),
        category: form.category,
        score: form.score === "" ? null : Number(form.score),
        maxScore: form.maxScore === "" ? null : Number(form.maxScore),
        weight: form.weight === "" ? 0 : Number(form.weight),
        gradedDate: form.gradedDate || null,
      };
      if (editId) await update(editId, payload); else await create(payload);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }
  async function onDelete(x) {
    if (!window.confirm(`Delete "${x.title}"?`)) return;
    await remove(x.id);
  }

  return (
    <Folder
      testId="grades-folder"
      tone="sun"
      icon={<Award size={13} strokeWidth={2.4} />}
      label="Grades"
      badge={<button type="button" onClick={() => openAdd()} className="flex items-center gap-0.5 -my-1 min-h-6 rounded-full px-2 py-1 text-[10px] font-black text-warn-ink hover:bg-[rgb(var(--warn)/0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"><Plus size={11} strokeWidth={3} /> Add</button>}
    >
      {g && (
        <div className="flex items-center gap-2 mb-2">
          <Badge tone={g.points >= 3 ? "success" : g.points >= 2 ? "info" : "focus"}>{g.percent}% · {g.letter}</Badge>
          <span className="text-[11px] text-muted">from {grades.length} score{grades.length === 1 ? "" : "s"}</span>
        </div>
      )}
      {firstLoad ? (
        <PanelLoading message="Loading grades…" />
      ) : grades.length === 0 ? (
        <div>
          <p className="text-sm font-black text-ink">No grades yet</p>
          <p className="text-xs text-muted mt-0.5 mb-3">Add a quiz, assignment or exam score to see your grade for this subject.</p>
          {/* Quick starts: each opens the form with that kind already picked */}
          <div className="flex flex-wrap gap-1.5">
            {["Quiz", "Assignment", "Midterm", "Final"].map((c) => (
              <button key={c} type="button" onClick={() => openAdd(c)} className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-black text-warn-ink hover:bg-highlight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">{c}</button>
            ))}
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-[rgb(var(--ink)/0.07)] max-h-64 overflow-y-auto pr-1">
          {grades.map((x) => {
            const pct = x.maxScore > 0 ? Math.round((x.score / x.maxScore) * 1000) / 10 : null;
            return (
              <li key={x.id} className="flex items-center gap-3 py-2.5">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-ink text-sm truncate">{x.title}</span>
                    {x.category && <Badge tone="muted">{x.category}</Badge>}
                  </div>
                  <p className="text-xs text-muted">
                    {x.score ?? "—"}/{x.maxScore ?? "—"}{pct != null ? ` · ${pct}%` : ""}{x.weight ? ` · wt ${x.weight}%` : ""}
                  </p>
                </div>
                <button onClick={() => openEdit(x)} className="p-1.5 max-sm:p-2.5 rounded-lg text-muted hover:text-brand hover:bg-brand/10 transition-colors" title="Edit grade"><Pencil size={15} /></button>
                <DeleteButton onClick={() => onDelete(x)} title="Delete grade" />
              </li>
            );
          })}
        </ul>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editId ? "Edit grade" : "Add grade"}>
        <div className="space-y-4">
          <Field label="Title"><Input value={form.title} onChange={(e) => setF("title", e.target.value)} placeholder="e.g. Quiz 1" autoFocus /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={form.category} onChange={(e) => setF("category", e.target.value)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Weight (%)"><Input type="number" min="0" value={form.weight} onChange={(e) => setF("weight", e.target.value)} placeholder="20" /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Score"><Input type="number" min="0" step="0.5" value={form.score} onChange={(e) => setF("score", e.target.value)} placeholder="18" /></Field>
            <Field label="Out of"><Input type="number" min="0" step="0.5" value={form.maxScore} onChange={(e) => setF("maxScore", e.target.value)} placeholder="20" /></Field>
          </div>
          <Field label="Date"><Input type="date" value={form.gradedDate} onChange={(e) => setF("gradedDate", e.target.value)} /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={save} disabled={saving || !form.title.trim()}>{saving ? "Saving…" : editId ? "Save" : "Add grade"}</Button>
          </div>
        </div>
      </Modal>
    </Folder>
  );
}

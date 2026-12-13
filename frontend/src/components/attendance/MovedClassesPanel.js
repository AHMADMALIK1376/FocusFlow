// One class moved off its timetable slot for one date: a teacher taking Saturday's class
// on the Sunday instead, or calling it off for that week only. The timetable itself is
// not changed — next week stays as it was.
import React, { useState, useEffect, useCallback } from "react";
import { CalendarSync, Plus, TriangleAlert } from "lucide-react";
import { Button, Input, Select, Badge, EmptyState, DeleteButton } from "../ui";
import Folder from "../dashboard/folder/Folder";

import { PanelLoading, useFirstLoad } from "../common/LoadingSpinner";
import { classMoveAPI, subjectAPI } from "../../services/api";
import { todayKey, spanLabel } from "./DaysOffPanel";

// Only the folder's back is coloured; the pocket with the text stays the plain card colour.
const PLAIN_FRONT = { front: "rgb(var(--surface))" };

// "Compiler Construction · Tuesday 13:15" — enough to tell two slots of one subject apart.
export function slotLabel(subjectName, slot) {
  return `${subjectName} · ${slot.day}${slot.start ? ` ${slot.start}` : ""}`;
}

// Every timetable slot the student has, flattened out of their subjects.
export function slotsOf(subjects = []) {
  const out = [];
  for (const s of subjects || []) {
    if (!s || s.isArchived) continue;
    for (const slot of s.schedule || []) {
      if (slot && slot.id) out.push({ id: slot.id, label: slotLabel(s.name, slot), day: slot.day, start: slot.start, end: slot.end });
    }
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}

const BLANK = { scheduleId: "", fromDate: todayKey(), outcome: "moved", toDate: todayKey(), startTime: "", endTime: "", note: "" };

export default function MovedClassesPanel() {
  const [items, setItems] = useState([]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const firstLoad = useFirstLoad(loading);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [clashes, setClashes] = useState([]);
  const [form, setForm] = useState(BLANK);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [moves, subjects] = await Promise.all([classMoveAPI.getAll(), subjectAPI.getAll()]);
      setItems(Array.isArray(moves) ? moves : []);
      setSlots(slotsOf(subjects));
    } catch {
      /* leave what is already on screen */
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  async function save(e) {
    e.preventDefault();
    setError("");
    setClashes([]);
    setSaving(true);
    try {
      const calledOff = form.outcome === "off";
      const res = await classMoveAPI.create({
        scheduleId: form.scheduleId,
        fromDate: form.fromDate,
        ...(calledOff ? {} : {
          toDate: form.toDate,
          ...(form.startTime ? { startTime: form.startTime } : {}),
          ...(form.endTime ? { endTime: form.endTime } : {}),
        }),
        note: form.note.trim(),
      });
      // Saved either way: a clash is something to know about, not a reason to refuse what
      // the university actually did.
      setClashes(Array.isArray(res?.clashes) ? res.clashes : []);
      setForm(BLANK);
      setOpen(false);
      await refresh();
    } catch (err) {
      setError(err?.message || "Could not save that move.");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(id) {
    await classMoveAPI.remove(id);
    setClashes([]);
    await refresh();
  }

  const calledOff = form.outcome === "off";

  return (
    <Folder tone="info" colors={PLAIN_FRONT} icon={<CalendarSync size={13} aria-hidden="true" />} label="Moved classes" testId="moved-classes-folder" className="self-start hover-scroll-host" style={{ "--scroll-bar": "var(--info-ink)" }}>
      <div className="flex items-center justify-between gap-3 mb-2">
        <p className="text-xs font-bold text-info-ink min-w-0" title="One class on one date: a teacher taking it another day, or calling it off that week">
          {items.length === 0 ? "A class on another day" : `${items.length} moved`}
        </p>
        <Button size="sm" variant="soft" onClick={() => setOpen((o) => !o)} className="w-9 !px-0 shrink-0" disabled={slots.length === 0} aria-label="Move a class" aria-expanded={open} title="Move a class">
          <Plus size={16} />
        </Button>
      </div>

      {clashes.length > 0 && (
        <div className="mb-4 rounded-xl border border-warn/40 bg-warn/10 p-3" role="status">
          <p className="flex items-center gap-2 text-xs font-bold text-ink">
            <TriangleAlert size={14} className="text-warn" aria-hidden="true" /> Saved — but that day now has two classes at once
          </p>
          <ul className="mt-1.5 space-y-0.5 text-[11px] text-ink/80">
            {clashes.map((c, i) => (
              <li key={i}>{c.a} ({c.aAt}) and {c.b} ({c.bAt})</li>
            ))}
          </ul>
        </div>
      )}

      {open && (
        <form onSubmit={save} className="mb-4 grid gap-3 sm:grid-cols-4 items-end">
          <label className="text-xs font-bold text-muted sm:col-span-2">
            Which class
            <Select value={form.scheduleId} onChange={(e) => setForm((f) => ({ ...f, scheduleId: e.target.value }))} className="mt-1 !py-2 text-sm" required>
              <option value="">Pick a class…</option>
              {slots.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </Select>
          </label>
          <label className="text-xs font-bold text-muted">
            Was due on
            <Input type="date" value={form.fromDate} onChange={(e) => setForm((f) => ({ ...f, fromDate: e.target.value }))} className="mt-1 !py-2 text-sm" required />
          </label>
          <label className="text-xs font-bold text-muted">
            What happened
            <Select value={form.outcome} onChange={(e) => setForm((f) => ({ ...f, outcome: e.target.value }))} className="mt-1 !py-2 text-sm">
              <option value="moved">Moved to another day</option>
              <option value="off">Called off that week</option>
            </Select>
          </label>

          {!calledOff && (
            <>
              <label className="text-xs font-bold text-muted">
                Now on
                <Input type="date" value={form.toDate} onChange={(e) => setForm((f) => ({ ...f, toDate: e.target.value }))} className="mt-1 !py-2 text-sm" required />
              </label>
              <label className="text-xs font-bold text-muted">
                New start <span className="font-normal">(optional)</span>
                <Input type="time" value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} className="mt-1 !py-2 text-sm" />
              </label>
              <label className="text-xs font-bold text-muted">
                New end <span className="font-normal">(optional)</span>
                <Input type="time" value={form.endTime} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} className="mt-1 !py-2 text-sm" />
              </label>
            </>
          )}
          <label className="text-xs font-bold text-muted sm:col-span-2">
            Note <span className="font-normal">(optional)</span>
            <Input value={form.note} maxLength={200} placeholder="Sir moved it to Sunday" onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} className="mt-1 !py-2 text-sm" />
          </label>

          <div className="sm:col-span-4 flex items-center gap-3">
            <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
            <Button type="button" size="sm" variant="soft" onClick={() => { setOpen(false); setError(""); }}>Cancel</Button>
            {error && <span className="text-xs text-focus">{error}</span>}
          </div>
        </form>
      )}

      {firstLoad ? (
        <PanelLoading message="Loading moved classes…" />
      ) : slots.length === 0 ? (
        <EmptyState compact icon={CalendarSync} title="No timetable yet" description="Add a class to a subject first, then you can move it for a single date" />
      ) : items.length === 0 ? (
        <EmptyState
          compact
          icon={CalendarSync}
          title="Nothing moved"
          description="If a teacher takes a class on another day, record it here and the reminders follow it"
        />
      ) : (
        <div className="relative">
        <ul className="hover-scroll divide-y divide-[rgb(var(--ink)/0.07)] overflow-y-auto overscroll-contain pr-2 -mr-2" style={{ maxHeight: "7.5rem" }}>
          {items.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2.5">
              <CalendarSync size={14} className="shrink-0 text-brand-ink" aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold text-ink truncate">{m.subjectName || "Class"}</span>
                <span className="block text-xs text-muted">
                  {spanLabel(m.fromDate, m.fromDate)}
                  {m.toDate ? ` → ${spanLabel(m.toDate, m.toDate)}` : ""}
                  {m.startTime ? `, ${m.startTime}${m.endTime ? `–${m.endTime}` : ""}` : ""}
                </span>
              </span>
              <Badge tone={m.toDate ? "warn" : "muted"}>{m.toDate ? "Moved" : "Called off"}</Badge>
              <DeleteButton onClick={() => onDelete(m.id)} title="Put it back" />
            </li>
          ))}
        </ul>
        {items.length > 2 && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-b from-transparent to-[rgb(var(--surface))] transition-opacity duration-300 group-hover:opacity-0 group-focus-within:opacity-0" />
        )}
        </div>
      )}
    </Folder>
  );
}

// Days with no classes: a holiday, a paper period, or a one-off day the university
// called off. While a day is covered by one of these, reminders stop asking you to mark
// attendance for classes that are not happening (backend: utils/reminders.js overrideFor).
import React, { useState, useEffect, useCallback } from "react";
import { CalendarOff, Plus, Download } from "lucide-react";
import { Button, Input, Select, Badge, EmptyState, DeleteButton } from "../ui";
import Folder from "../dashboard/folder/Folder";

import { PanelLoading, useFirstLoad } from "../common/LoadingSpinner";
import { calendarOverrideAPI } from "../../services/api";

// Only the folder's back is coloured; the pocket with the text stays the plain card colour.
const PLAIN_FRONT = { front: "rgb(var(--surface))" };

// The student's own today, not UTC's: in Pakistan, toISOString() before 05:00 still
// says yesterday, and the form would open on the wrong day.
export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const TODAY = () => todayKey();

// substitute_day is the odd one out: classes DO happen, taken from another weekday.
// When a holiday kills a Monday, the university runs Monday's timetable on the Saturday.
export const KIND_LABELS = { holiday: "Holiday", exam_period: "Papers", no_class: "No classes", substitute_day: "Swapped day" };
const KIND_TONE = { holiday: "success", exam_period: "focus", no_class: "muted", substitute_day: "warn" };
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// "2026-11-09" → "9 Nov 2026"; a range shows both ends, one day shows once.
export function spanLabel(startDate, endDate) {
  const show = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return startDate === endDate ? show(startDate) : `${show(startDate)} – ${show(endDate)}`;
}

export default function DaysOffPanel() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const firstLoad = useFirstLoad(loading);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ kind: "holiday", startDate: TODAY(), endDate: TODAY(), label: "", followsWeekday: "Monday" });
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await calendarOverrideAPI.getAll();
      setItems(Array.isArray(rows) ? rows : []);
    } catch {
      /* leave what is already on screen */
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  // Moving the start past the end drags the end with it, so the range is never backwards.
  function setStart(startDate) {
    setForm((f) => ({ ...f, startDate, endDate: f.endDate < startDate ? startDate : f.endDate }));
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      // A swapped day is one date following one weekday; the others are a range.
      const swap = form.kind === "substitute_day";
      await calendarOverrideAPI.create({
        kind: form.kind,
        startDate: form.startDate,
        endDate: swap ? form.startDate : form.endDate,
        label: form.label.trim(),
        ...(swap ? { followsWeekday: form.followsWeekday } : {}),
      });
      setForm({ kind: "holiday", startDate: TODAY(), endDate: TODAY(), label: "", followsWeekday: "Monday" });
      setOpen(false);
      await refresh();
    } catch (err) {
      setError(err?.message || "Could not save those days.");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(id) {
    await calendarOverrideAPI.remove(id);
    await refresh();
  }

  // Official public holidays only. Paper periods, university breaks and days called off
  // for rain are on no public calendar, so they stay marked by hand.
  async function importHolidays() {
    setError("");
    setImported(null);
    setImporting(true);
    try {
      const res = await calendarOverrideAPI.importHolidays(new Date().getFullYear());
      setImported({ added: (res && res.added) || [], skipped: (res && res.skipped) || [] });
      await refresh();
    } catch (err) {
      setError(err?.message || "Could not read the public holiday calendar.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <Folder tone="sun" colors={PLAIN_FRONT} icon={<CalendarOff size={13} aria-hidden="true" />} label="Days off" testId="days-off-folder" className="self-start hover-scroll-host" style={{ "--scroll-bar": "var(--warn-ink)" }}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-2">
        <p className="text-xs font-bold text-warn-ink min-w-0" title="Holidays, paper days, and days running another day's timetable">
          {items.length === 0 ? "Holidays and paper days" : `${items.length} marked`}
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <Button size="sm" variant="soft" onClick={importHolidays} disabled={importing} className="gap-1" title="Add this year's official public holidays">
            <Download size={14} /> {importing ? "Getting…" : "Public holidays"}
          </Button>
          <Button size="sm" variant="soft" onClick={() => setOpen((o) => !o)} className="w-9 !px-0" aria-label="Add days off" aria-expanded={open} title="Add days off">
            <Plus size={16} />
          </Button>
        </div>
      </div>

      {error && (
        <p className="mb-4 rounded-xl border border-focus/30 bg-focus/10 px-3 py-2 text-xs text-ink" role="alert">{error}</p>
      )}

      {imported && (
        <div className="mb-4 rounded-xl border border-[rgb(var(--ink)/0.12)] bg-[rgb(var(--sage)/0.18)] p-3" role="status">
          <p className="text-xs font-bold text-ink">
            {imported.added.length === 0
              ? "Nothing new — every public holiday this year is already marked."
              : `Added ${imported.added.length} public holiday${imported.added.length === 1 ? "" : "s"}.`}
          </p>
          {imported.skipped.length > 0 && (
            <p className="mt-1 text-[11px] text-muted">Left alone, because you had already marked those days: {imported.skipped.join(", ")}.</p>
          )}
          <p className="mt-1 text-[11px] text-muted">Official holidays only — papers, university breaks and days called off at short notice still need adding by hand.</p>
        </div>
      )}

      {open && (
        <form onSubmit={save} className="mb-4 grid gap-3 sm:grid-cols-4 items-end">
          <label className="text-xs font-bold text-muted sm:col-span-1">
            What
            <Select value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))} className="mt-1 !py-2 text-sm">
              {Object.entries(KIND_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </label>
          <label className="text-xs font-bold text-muted">
            {form.kind === "substitute_day" ? "Date" : "From"}
            <Input type="date" value={form.startDate} onChange={(e) => setStart(e.target.value)} className="mt-1 !py-2 text-sm" required />
          </label>
          {form.kind === "substitute_day" ? (
            <label className="text-xs font-bold text-muted">
              Runs which day
              <Select value={form.followsWeekday} onChange={(e) => setForm((f) => ({ ...f, followsWeekday: e.target.value }))} className="mt-1 !py-2 text-sm">
                {WEEKDAYS.map((d) => <option key={d} value={d}>{d}'s classes</option>)}
              </Select>
            </label>
          ) : (
            <label className="text-xs font-bold text-muted">
              To
              <Input type="date" value={form.endDate} min={form.startDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} className="mt-1 !py-2 text-sm" required />
            </label>
          )}
          <label className="text-xs font-bold text-muted">
            Name
            <Input value={form.label} maxLength={100} placeholder="Iqbal Day, Midterms…" onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} className="mt-1 !py-2 text-sm" />
          </label>
          <div className="sm:col-span-4 flex items-center gap-3">
            <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
            <Button type="button" size="sm" variant="soft" onClick={() => { setOpen(false); setError(""); }}>Cancel</Button>
          </div>
        </form>
      )}

      {firstLoad ? (
        <PanelLoading message="Loading days off…" />
      ) : items.length === 0 ? (
        <EmptyState
          compact
          icon={CalendarOff}
          title="Nothing marked"
          description="Add your paper dates, a holiday, or a weekend running another day's classes"
        />
      ) : (
        <div className="relative">
        <ul className="hover-scroll divide-y divide-[rgb(var(--ink)/0.07)] overflow-y-auto overscroll-contain pr-2 -mr-2" style={{ maxHeight: "11rem" }}>
          {items.map((o) => (
            <li key={o.id} className="flex items-center gap-3 py-2.5">
              <span className="w-3.5 h-3.5 rounded-[4px] border border-dashed border-ink/45 shrink-0" aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold text-ink truncate">{o.label || KIND_LABELS[o.kind] || o.kind}</span>
                <span className="block text-xs text-muted">
                  {o.followsWeekday ? `runs ${o.followsWeekday}'s classes · ` : ""}{spanLabel(o.startDate, o.endDate)}
                </span>
              </span>
              <Badge tone={KIND_TONE[o.kind] || "muted"}>{KIND_LABELS[o.kind] || o.kind}</Badge>
              <DeleteButton onClick={() => onDelete(o.id)} title="Remove" />
            </li>
          ))}
        </ul>
        {items.length > 3 && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-b from-transparent to-[rgb(var(--surface))] transition-opacity duration-300 group-hover:opacity-0 group-focus-within:opacity-0" />
        )}
        </div>
      )}
    </Folder>
  );
}

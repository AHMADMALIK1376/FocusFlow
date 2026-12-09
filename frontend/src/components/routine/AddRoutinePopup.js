import React, { useEffect, useState } from "react";
import { Plus, Pencil, Clock } from "lucide-react";
import RoutinePopup, { FieldLabel, Chip, DayCircles, Swatches, PopupButton } from "./RoutinePopup";
import { ROUTINE_COLORS, DAY_PRESETS, TIME_PRESETS, sameDays, orderDays, daysLabel, colorName } from "../../features/routine/routinePlan";
import { formatTime12h } from "./DonutChart";

const input = "w-full rounded-2xl bg-surface-2 py-3 pl-11 pr-4 text-[15px] font-black text-ink placeholder:text-muted placeholder:font-semibold outline-none focus:ring-2 focus:ring-focus-ring";

// A small picture of the activity as it will show in the day's ring.
export function RoutinePreview({ color, name, time, days }) {
  return (
    <div className="mt-4 hidden sm:block rounded-[18px] bg-surface-2 px-3.5 py-3" data-testid="routine-preview">
      <p className="mb-2 text-[10px] font-black uppercase tracking-[0.08em] text-muted">How it will look</p>
      <div className="flex items-center gap-3">
        <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
          <circle cx="22" cy="22" r="16" fill="none" strokeWidth="8" style={{ stroke: "rgb(var(--ink) / 0.08)" }} />
          <circle cx="22" cy="22" r="16" fill="none" strokeWidth="8" strokeDasharray="30 100.5" transform="rotate(-90 22 22)" style={{ stroke: color }} />
        </svg>
        <div className="min-w-0">
          <p className="text-[11px] font-black text-muted">{time ? formatTime12h(time) : "Pick a time"}</p>
          <p className="flex items-center gap-1.5 text-sm font-black text-ink truncate"><span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />{name || "Your activity"}</p>
          <p className="text-[11px] font-bold text-muted-ink truncate">{days.length ? daysLabel(days) : "No days yet"}</p>
        </div>
      </div>
    </div>
  );
}

// Add an activity: name, time, days, colour. onAdd({ activity, time, repeatOn, dayColors }) resolves when saved
// (or throws, and the message shows here).
export default function AddRoutinePopup({ open, onClose, onAdd, initialColor, count = 0 }) {
  const [activity, setActivity] = useState("");
  const [time, setTime] = useState("");
  const [days, setDays] = useState([]);
  const [color, setColor] = useState(initialColor || ROUTINE_COLORS[0].color);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setActivity(""); setTime(""); setDays([]); setError(""); setBusy(false);
    setColor(initialColor || ROUTINE_COLORS[0].color);
  }, [open, initialColor]);

  const toggle = (d) => setDays((p) => (p.includes(d) ? p.filter((x) => x !== d) : orderDays([...p, d])));

  async function submit() {
    if (busy) return;
    if (!activity.trim()) return setError("Give the activity a name.");
    if (!time) return setError("Pick a time.");
    if (!days.length) return setError("Pick at least one day.");
    setBusy(true);
    setError("");
    try {
      const repeatOn = orderDays(days);
      await onAdd({ activity: activity.trim(), time, repeatOn, dayColors: Object.fromEntries(repeatOn.map((d) => [d, color])) });
    } catch (e) {
      setError(e?.message || "Could not add it. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <RoutinePopup open={open} onClose={onClose} tone="coral" icon={Plus} eyebrow="New activity" title="Add an activity"
      subtitle="It repeats every week on the days you pick." testId="add-routine-popup"
      footer={<>
        <span className="basis-full sm:basis-0 sm:flex-1 text-xs font-bold text-muted">{count} activit{count === 1 ? "y" : "ies"} in your weekly routine</span>
        <div className="ml-auto flex gap-2.5">
          <PopupButton onClick={onClose}>Cancel</PopupButton>
          <PopupButton kind="primary" onClick={submit} disabled={busy}><Plus size={15} strokeWidth={2.8} /> {busy ? "Adding…" : "Add to routine"}</PopupButton>
        </div>
      </>}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-4 sm:gap-6">
        <div>
          <FieldLabel htmlFor="routine-name">What</FieldLabel>
          <div className="relative">
            <Pencil size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand" aria-hidden="true" />
            <input id="routine-name" className={input} placeholder="e.g. Morning gym" value={activity} onChange={(e) => { setActivity(e.target.value); setError(""); }} maxLength={60} />
          </div>
          <div className="h-4" />
          <FieldLabel htmlFor="routine-time">At</FieldLabel>
          <div className="relative">
            <Clock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand" aria-hidden="true" />
            <input id="routine-time" type="time" className={input} value={time} onChange={(e) => { setTime(e.target.value); setError(""); }} />
          </div>
          <div className="flex gap-1.5 mt-2">
            {Object.entries(TIME_PRESETS).map(([label, t]) => <Chip key={label} on={time === t} onClick={() => setTime(t)}>{label}</Chip>)}
          </div>
          <div className="h-4" />
          <FieldLabel id="routine-days" right={days.length > 0 && <span className="text-[10px] font-black text-brand-ink">{days.length} day{days.length === 1 ? "" : "s"}</span>}>Repeats on</FieldLabel>
          <DayCircles days={days} onToggle={toggle} labelledBy="routine-days" />
          <div className="flex gap-1.5 mt-2.5">
            {Object.entries(DAY_PRESETS).map(([label, set]) => <Chip key={label} on={sameDays(days, set)} onClick={() => setDays(set)}>{label}</Chip>)}
          </div>
        </div>
        <div>
          <FieldLabel id="routine-colour" right={<span className="text-[10px] font-black text-muted-ink">{colorName(color)}</span>}>Colour</FieldLabel>
          <Swatches colors={ROUTINE_COLORS} value={color} onPick={setColor} labelledBy="routine-colour" />
          <RoutinePreview color={color} name={activity.trim()} time={time} days={days} />
        </div>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
      {error && <p role="alert" className="mt-3 text-xs font-bold text-focus-ink">{error}</p>}
    </RoutinePopup>
  );
}

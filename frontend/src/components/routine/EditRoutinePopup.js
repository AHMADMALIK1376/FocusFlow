// src/components/routine/EditRoutinePopup.js
import React, { useEffect, useState } from "react";
import { Pencil, Clock, Flame, Trash2 } from "lucide-react";
import RoutinePopup, { FieldLabel, DayCircles, Swatches, PopupButton } from "./RoutinePopup";
import { ROUTINE_COLORS, DEFAULT_ROUTINE_COLOR, orderDays, weeksDone } from "../../features/routine/routinePlan";
import { cx } from "../ui/cx";

const input = "w-full rounded-2xl bg-surface-2 py-3 pl-11 pr-4 text-[15px] font-black text-ink outline-none focus:ring-2 focus:ring-focus-ring";

// Edit an activity: name, time, days, and one colour or a colour per day. onSave(id, data) as before;
// onDelete() opens the Remove pop-up for it.
export default function EditRoutinePopup({ routine, onClose, onSave, onDelete }) {
  const [activity, setActivity] = useState("");
  const [time, setTime] = useState("");
  const [days, setDays] = useState([]);
  const [dayColors, setDayColors] = useState({});
  const [perDay, setPerDay] = useState(false);
  const [colorDay, setColorDay] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!routine) return;
    const repeat = orderDays(routine.repeatOn);
    const colors = { ...(routine.dayColors || {}) };
    repeat.forEach((d) => { if (!colors[d]) colors[d] = routine.color || DEFAULT_ROUTINE_COLOR; });
    setActivity(routine.activity || "");
    setTime(routine.time || "");
    setDays(repeat);
    setDayColors(colors);
    const distinct = new Set(repeat.map((d) => colors[d]));
    setPerDay(distinct.size > 1);
    setColorDay(repeat[0] || null);
    setError("");
  }, [routine]);

  const firstColor = dayColors[days[0]] || DEFAULT_ROUTINE_COLOR;
  const shown = perDay ? (dayColors[colorDay] || firstColor) : firstColor;

  const toggle = (d) => {
    setError("");
    if (days.includes(d)) {
      const next = days.filter((x) => x !== d);
      setDays(next);
      if (colorDay === d) setColorDay(next[0] || null);
    } else {
      // a new day starts in the activity's colour (or the chosen day's, when colours are per day)
      setDayColors((c) => ({ ...c, [d]: shown }));
      setDays(orderDays([...days, d]));
    }
  };

  const pick = (color) => {
    if (perDay && colorDay) setDayColors((c) => ({ ...c, [colorDay]: color }));
    else setDayColors((c) => ({ ...c, ...Object.fromEntries(days.map((d) => [d, color])) }));
  };

  const setMode = (per) => {
    setPerDay(per);
    if (!per) setDayColors((c) => ({ ...c, ...Object.fromEntries(days.map((d) => [d, firstColor])) }));
    else if (!colorDay) setColorDay(days[0] || null);
  };

  const [busy, setBusy] = useState(false);
  const save = () => {
    if (busy) return;
    if (!activity.trim()) return setError("Give the activity a name.");
    if (!time) return setError("Pick a time.");
    if (!days.length) return setError("Keep at least one day.");
    const kept = Object.fromEntries(days.map((d) => [d, dayColors[d] || firstColor]));
    setBusy(true);
    Promise.resolve(onSave(routine.id, { activity: activity.trim(), time, repeatOn: days, dayColors: kept })).finally(() => setBusy(false));
  };

  const weeks = weeksDone(routine?.completedDays);

  return (
    <RoutinePopup open={Boolean(routine)} onClose={onClose} tone="info" icon={Pencil} eyebrow="Edit activity"
      title={`Edit "${routine?.activity || ""}"`} subtitle="Changes apply to every week it repeats." testId="edit-routine-popup"
      footer={<>
        <span className="basis-full sm:basis-0 sm:flex-1">
          {onDelete && (
            <button type="button" onClick={onDelete} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 -ml-2 text-[13px] font-black text-focus-ink hover:bg-[rgb(var(--focus)/0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
              <Trash2 size={15} aria-hidden="true" /> Delete activity
            </button>
          )}
        </span>
        <div className="ml-auto flex gap-2.5">
          <PopupButton onClick={onClose}>Cancel</PopupButton>
          <PopupButton kind="info" onClick={save} disabled={busy}>Save changes</PopupButton>
        </div>
      </>}>
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-4 sm:gap-6">
        <div>
          <FieldLabel htmlFor="edit-routine-name">What</FieldLabel>
          <div className="relative">
            <Pencil size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-info-ink" aria-hidden="true" />
            <input id="edit-routine-name" className={input} value={activity} onChange={(e) => { setActivity(e.target.value); setError(""); }} maxLength={60} />
          </div>
          <div className="h-4" />
          <FieldLabel htmlFor="edit-routine-time">At</FieldLabel>
          <div className="relative">
            <Clock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-info-ink" aria-hidden="true" />
            <input id="edit-routine-time" type="time" className={input} value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <div className="h-4" />
          <FieldLabel id="edit-routine-days" right={<span className="text-[10px] font-black text-info-ink">{days.length} day{days.length === 1 ? "" : "s"}</span>}>Repeats on</FieldLabel>
          <DayCircles days={days} onToggle={toggle} tone="info" labelledBy="edit-routine-days" />
          <p className="mt-3.5 flex items-center gap-2 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-xs font-black text-ink">
            <Flame size={15} className="text-success-ink" aria-hidden="true" /> Done {weeks} of the last 8 weeks
          </p>
        </div>
        <div>
          <FieldLabel id="edit-routine-colour">Colour</FieldLabel>
          <div role="group" aria-label="Colour mode" className="flex rounded-full bg-surface-2 p-1 mb-3">
            {[[false, "One colour"], [true, "A colour per day"]].map(([per, label]) => (
              <button key={label} type="button" onClick={() => setMode(per)} aria-pressed={perDay === per}
                className={cx("flex-1 rounded-full py-1.5 text-xs font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                  perDay === per ? "bg-surface text-info-ink shadow-neu-sm" : "text-muted-ink")}>
                {label}
              </button>
            ))}
          </div>
          {perDay && (
            <div role="group" aria-label="Day to colour" className="flex flex-wrap gap-1.5 mb-3">
              {days.map((d) => (
                <button key={d} type="button" onClick={() => setColorDay(d)} aria-pressed={colorDay === d}
                  className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                    colorDay === d ? "ring-2 ring-focus-ring bg-surface text-ink" : "bg-surface-2 text-muted-ink")}>
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: dayColors[d] || firstColor }} />{d}
                </button>
              ))}
            </div>
          )}
          <Swatches colors={ROUTINE_COLORS} value={shown} onPick={pick} labelledBy="edit-routine-colour" />
        </div>
      </div>
      {error && <p role="alert" className="mt-3 text-xs font-bold text-focus-ink">{error}</p>}
    </RoutinePopup>
  );
}

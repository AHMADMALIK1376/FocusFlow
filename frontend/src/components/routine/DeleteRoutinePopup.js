// src/components/routine/DeleteRoutinePopup.js
import React, { useEffect, useState } from "react";
import { Trash2, Info } from "lucide-react";
import RoutinePopup, { FieldLabel, Chip, DayCircles, PopupButton } from "./RoutinePopup";
import { orderDays, removalSummary, listDays, DEFAULT_ROUTINE_COLOR } from "../../features/routine/routinePlan";
import { cx } from "../ui/cx";

// Remove an activity from some or all of its days, or clear the whole week. The sentence at the bottom
// says exactly what will happen before anything is removed.
// onDelete as before: ('ALL_ROUTINES', 'entireWeek') | (id, 'all') | (id, ['Mon', ...]).
// totalCount: how many activities the whole week has (what "Clear the whole week" removes).
export default function DeleteRoutinePopup({ routine, allRoutines, onClose, onDelete, day, totalCount }) {
  const [whole, setWhole] = useState(false);
  const [id, setId] = useState(null);
  const [some, setSome] = useState(false);
  const [days, setDays] = useState([]);
  const list = (allRoutines || []).length ? allRoutines : routine ? [routine] : [];

  useEffect(() => {
    if (!routine) return;
    setWhole(false);
    setId(routine.id);
    const repeat = orderDays(routine.repeatOn);
    // Opened from a day: start with just that day, when the activity repeats on others too.
    const startSome = Boolean(day) && repeat.includes(day) && repeat.length > 1;
    setSome(startSome);
    setDays(startSome ? [day] : []);
  }, [routine, day]);

  const current = list.find((r) => r.id === id) || routine;
  const repeat = orderDays(current?.repeatOn);
  const removing = whole ? [] : some ? days : repeat;
  const summary = removalSummary({ whole, name: current?.activity, repeatOn: repeat, removing, count: totalCount ?? list.length });
  const ready = whole || (id && (!some || days.length > 0));

  const pickActivity = (r) => { setId(r.id); setDays([]); setSome(false); };
  const toggle = (d) => setDays((p) => (p.includes(d) ? p.filter((x) => x !== d) : orderDays([...p, d])));

  const [busy, setBusy] = useState(false);
  const confirm = () => {
    if (!ready || busy) return;
    setBusy(true);
    Promise.resolve(whole ? onDelete("ALL_ROUTINES", "entireWeek") : onDelete(id, some ? days : "all")).finally(() => setBusy(false));
  };

  const action = whole ? "Clear the whole week" : !some || days.length === repeat.length ? "Remove completely" : `Remove from ${days.length === 1 ? listDays(days) : `${days.length} days`}`;

  return (
    <RoutinePopup open={Boolean(routine)} onClose={onClose} tone="danger" icon={Trash2} eyebrow="Remove" width="max-w-[500px]"
      title="Remove from your routine" subtitle="Pick what to remove. Nothing else changes." testId="delete-routine-popup"
      footer={<>
        <span className="hidden sm:block sm:flex-1" />
        <div className="ml-auto flex gap-2.5">
          <PopupButton onClick={onClose}>Cancel</PopupButton>
          <PopupButton kind="danger" onClick={confirm} disabled={!ready || busy}>{action}</PopupButton>
        </div>
      </>}>
      <div role="group" aria-label="What to remove" className="flex rounded-full bg-surface-2 p-1 mb-4">
        {[[false, "One activity"], [true, "Clear the whole week"]].map(([w, label]) => (
          <button key={label} type="button" onClick={() => setWhole(w)} aria-pressed={whole === w}
            className={cx("flex-1 rounded-full py-2 text-xs font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
              whole === w ? "bg-surface text-focus-ink shadow-neu-sm" : "text-muted-ink")}>
            {label}
          </button>
        ))}
      </div>

      {!whole && (
        <>
          <FieldLabel id="remove-which">Which one</FieldLabel>
          <div role="group" aria-labelledby="remove-which" className="flex flex-wrap gap-1.5 mb-4">
            {list.map((r) => {
              const on = r.id === id;
              const c = r.dayColors?.[orderDays(r.repeatOn)[0]] || r.color || DEFAULT_ROUTINE_COLOR;
              return (
                <button key={r.id} type="button" onClick={() => pickActivity(r)} aria-pressed={on}
                  className={cx("inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-2 text-xs font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                    on ? "bg-[rgb(var(--focus)/0.12)] text-focus-ink shadow-[inset_0_0_0_1.5px_rgb(var(--focus)/0.4)]" : "bg-surface-2 text-ink")}>
                  <span className="w-2.5 h-2.5 shrink-0 rounded-full" style={{ background: c }} /><span className="truncate">{r.activity}</span>
                </button>
              );
            })}
          </div>
          <FieldLabel id="remove-from">From</FieldLabel>
          <div className="flex gap-1.5 mb-2.5">
            <Chip on={!some} onClick={() => { setSome(false); setDays([]); }}>Every day it repeats</Chip>
            <Chip on={some} onClick={() => setSome(true)} disabled={repeat.length < 2}>Only some days</Chip>
          </div>
          {some && <DayCircles days={days} onToggle={toggle} allowed={repeat} tone="focus" labelledBy="remove-from" />}
        </>
      )}

      <p role="status" className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[rgb(var(--focus)/0.1)] px-3.5 py-3 text-[12.5px] font-bold text-ink leading-snug" data-testid="remove-summary">
        <Info size={16} className="mt-px shrink-0 text-focus-ink" aria-hidden="true" />{summary}
      </p>
    </RoutinePopup>
  );
}

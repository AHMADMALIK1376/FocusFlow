import React from "react";
import { Pencil } from "lucide-react";
import { Checkbox, DeleteButton } from "../ui";
import { TYPE_COLORS } from "../charts/DeadlineSkyline";
import { subjectPalette } from "../subjects/subjectPalette";
import { countdownLabel, daysUntil } from "../../features/exams/examsLogic";
import { fmt12 } from "../../features/schedule/todayClasses";

// One exam or deadline: a tick box, a subject-coloured edge, the title with a type tag, where and how long,
// the countdown and the date. Edit and delete show on hover (always on touch screens).

export const typeRgb = (type) => TYPE_COLORS[type] || TYPE_COLORS.Deadline;
export const dateLabel = (date) => new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

export function TypeTag({ type }) {
  if (!type) return null;
  const c = typeRgb(type).join(",");
  return (
    <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black" style={{ background: `rgba(${c},0.2)`, color: "rgb(var(--ink))" }}>
      {type}
    </span>
  );
}

export default function ExamItem({ x, onToggle, onEdit, onDelete }) {
  const n = daysUntil(x.date);
  const tone = x.isDone ? "text-muted" : n < 0 ? "text-focus-ink" : n === 0 ? "text-brand-ink" : n <= 3 ? "text-warn-ink" : "text-ink";
  const edge = x.subjectColor ? subjectPalette(x.subjectColor).mid : "rgb(var(--ink) / 0.2)";
  const meta = [x.subjectName || "General", x.location, x.duration ? `${x.duration} min` : null].filter(Boolean).join(" · ");
  return (
    <li data-testid="exam-item" className="relative group flex items-center gap-3 rounded-2xl bg-surface shadow-neu-sm py-2.5 pl-4 pr-2.5">
      <span aria-hidden="true" className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r" style={{ background: edge }} />
      <Checkbox checked={x.isDone} size={22} onChange={() => onToggle(x.id)} label={`Done: ${x.title}`} />
      <div className="flex-1 min-w-0">
        <p className="flex items-center gap-2 min-w-0">
          <span className={`font-black text-sm truncate ${x.isDone ? "line-through text-muted" : "text-ink"}`}>{x.title}</span>
          <TypeTag type={x.type} />
        </p>
        <p className="text-xs text-muted truncate">{meta}</p>
        {x.notes && <p className="text-xs text-muted/80 break-words line-clamp-2">{x.notes}</p>}
      </div>
      <div className="text-right shrink-0">
        <p className={`text-xs font-black ${tone}`}>{x.isDone ? "Done" : countdownLabel(x.date)}</p>
        <p className="text-[11px] text-muted">{dateLabel(x.date)}{x.time ? ` · ${fmt12(x.time)}` : ""}</p>
      </div>
      <div className="flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
        <button type="button" onClick={() => onEdit(x)} className="p-1.5 max-sm:p-2.5 rounded-lg text-muted hover:text-brand hover:bg-brand/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring" title="Edit" aria-label={`Edit ${x.title}`}><Pencil size={15} /></button>
        <DeleteButton onClick={() => onDelete(x)} title={`Delete ${x.title}`} />
      </div>
    </li>
  );
}

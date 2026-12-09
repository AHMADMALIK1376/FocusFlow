import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Check, SquareKanban } from "lucide-react";
import { Button, Input, Badge, EmptyState, DeleteButton } from "../ui";
import { PanelLoading, useFirstLoad } from "../common/LoadingSpinner";
import AttachmentLinks from "../../features/lms/AttachmentLinks";
import AssignmentProgress from "./AssignmentProgress";
import { shortDate } from "../../features/subjects/subjectHub";

const COL_LABEL = { "col-todo": "To do", "col-doing": "In progress", "col-done": "Done" };
const COL_TONE = { "col-todo": "muted", "col-doing": "info", "col-done": "success" };

// One subject's assignments. The page owns the board data (useKanban) so the header shows the same count.
export default function AssignmentsPanel({ subjectId, kanban }) {
  const navigate = useNavigate();
  const { state, loading, addCard, moveCard, removeCard } = kanban;
  const firstLoad = useFirstLoad(loading);
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const cards = state.cards;

  async function add() {
    if (!title.trim()) return;
    setAdding(true);
    try {
      await addCard("col-todo", { title: title.trim(), subjectId });
      setTitle("");
    } finally {
      setAdding(false);
    }
  }

  return (
    <section data-testid="assignments-card" className="rounded-token-lg bg-surface shadow-neu p-5">
      <div className="flex items-center justify-between gap-2 mb-3.5">
        <h2 className="text-base font-black text-ink">Assignments</h2>
        <button type="button" onClick={() => navigate("/projects")} className="text-xs font-black text-brand-ink rounded hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">Board →</button>
      </div>
      {!firstLoad && <AssignmentProgress cards={cards} compact />}
      <div className="flex gap-2 mb-3">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New assignment…" aria-label="New assignment" onKeyDown={(e) => e.key === "Enter" && add()} className="!py-2.5 !px-3.5 text-sm !rounded-[14px] !bg-surface-2 !shadow-none" />
        <Button size="sm" variant="primary" onClick={add} disabled={adding || !title.trim()} className="shrink-0 gap-1"><Plus size={14} /> Add</Button>
      </div>
      {firstLoad ? (
        <PanelLoading message="Loading assignments…" />
      ) : cards.length === 0 ? (
        <EmptyState compact icon={SquareKanban} title="No assignments yet" description="Add one above" />
      ) : (
        <ul className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
          {cards.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-[14px] bg-surface-2 px-3.5 py-2.5">
              <button
                onClick={() => moveCard(c.id, c.columnId === "col-done" ? "col-todo" : "col-done", 0)}
                title="Toggle done"
                aria-label={c.columnId === "col-done" ? `Mark ${c.title} as not done` : `Mark ${c.title} as done`}
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${c.columnId === "col-done" ? "bg-success border-success text-on-success" : "border-[rgb(var(--brand)/0.4)]"}`}
              >
                {c.columnId === "col-done" && <Check size={12} />}
              </button>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-bold truncate ${c.columnId === "col-done" ? "line-through text-muted" : "text-ink"}`}>{c.title}</p>
                <div className="flex items-center gap-2">
                  <Badge tone={COL_TONE[c.columnId] || "muted"}>{COL_LABEL[c.columnId] || c.columnId}</Badge>
                  {c.dueDate && <span className="text-[10px] text-muted">Due {shortDate(c.dueDate)}</span>}
                </div>
                <AttachmentLinks files={c.files} />
              </div>
              <DeleteButton onClick={() => removeCard(c.id)} title="Delete" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

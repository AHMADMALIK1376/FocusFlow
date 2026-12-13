import React, { useMemo, useState } from "react";
import {
  DndContext, DragOverlay, closestCorners, pointerWithin, PointerSensor, KeyboardSensor, useSensor, useSensors, useDroppable,
} from "@dnd-kit/core";
import {
  SortableContext, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus, GripVertical, ScanText, Pencil, X, ListTodo, Loader, CheckCircle2, Check } from "lucide-react";
import { Card, Button, Input, cx, useToast } from "../components/ui";
import { PageLoading, useFirstLoad } from "../components/common/LoadingSpinner";
import Folder from "../components/dashboard/folder/Folder";
import { subjectPalette } from "../components/subjects/subjectPalette";
import { useKanban } from "../features/kanban/useKanban";
import { cardsByColumn, dropTarget } from "../features/kanban/kanbanLogic";
import { dueInfo, isOverdue } from "../features/kanban/dueInfo";
import { useSubjects } from "../features/subjects/useSubjects";
import ScanImportModal from "../features/scanner/ScanImportModal";
import { assignmentsScan } from "../features/scanner/kinds/assignments";
import PageMascot from "../components/common/PageMascot";
import AttachmentLinks from "../features/lms/AttachmentLinks";

// Each column is a folder: its back takes the column's colour, its front stays the plain card colour.
const COLUMN = {
  "col-todo": { tone: "coral", Icon: ListTodo, note: "What's left", bar: "--brand-ink" },
  "col-doing": { tone: "info", Icon: Loader, note: "What you're working on", bar: "--info-ink" },
  "col-done": { tone: "sage", Icon: CheckCircle2, note: "Finished", bar: "--success-ink" },
};
const PLAIN_FRONT = { front: "rgb(var(--surface))" };
const DUE_TONE = {
  overdue: "bg-[rgb(var(--focus)/0.12)] text-focus-ink",
  soon: "bg-[rgb(var(--warn)/0.16)] text-warn-ink",
  later: "bg-[rgb(var(--ink)/0.06)] text-muted",
  done: "bg-[rgb(var(--ink)/0.06)] text-muted",
};
// About five cards show; a longer column scrolls inside its folder (the scroller fades in on hover).
export const LIST_MAX = "28rem";

// Only cards you can see count as drop targets: a card scrolled out of its folder's list is ignored, so a
// drop near the bottom of a long folder (or on its "Add a task" box) cannot land beside a hidden card.
// Under the pointer first, then the nearest.
export function visibleOnly(containers) {
  return containers.filter((c) => {
    const node = c.node && c.node.current;
    const list = node && node.closest && node.closest("[data-scroll-list]");
    if (!list || list === node) return true;
    const r = node.getBoundingClientRect();
    const l = list.getBoundingClientRect();
    return r.bottom > l.top && r.top < l.bottom;
  });
}
function collision(args) {
  const droppableContainers = visibleOnly(args.droppableContainers);
  const hits = pointerWithin({ ...args, droppableContainers });
  return hits.length ? hits : closestCorners({ ...args, droppableContainers });
}

function TaskCard({ card, subject, done, onEdit, onRemove, overlay = false, dragHandle }) {
  const pal = subject ? subjectPalette(subject.color) : null;
  const due = dueInfo(card.dueDate, done);
  return (
    <div
      data-testid={overlay ? undefined : "task-card"}
      className={cx("relative bg-surface rounded-2xl shadow-neu-sm py-2.5 pr-2.5 pl-4 group", overlay && "rotate-[-2deg] shadow-lg")}
    >
      <span aria-hidden="true" className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r" style={{ background: pal ? pal.mid : "rgb(var(--ink) / 0.15)" }} />
      <div className="flex items-start gap-2">
        <span
          aria-hidden="true"
          className={cx("mt-0.5 w-4 h-4 rounded-full shrink-0 grid place-items-center", done ? "bg-success text-on-brand" : "border-2 border-ink/25")}
        >
          {done && <Check size={10} strokeWidth={3.5} />}
        </span>
        <div className="flex-1 min-w-0">
          <p className={cx("text-sm font-black break-words", done ? "text-muted line-through" : "text-ink")}>{card.title}</p>
          {card.note && <p className="text-xs text-muted mt-0.5 break-words whitespace-pre-line line-clamp-2">{card.note}</p>}
          {!overlay && <AttachmentLinks files={card.files} />}
          {(card.subjectName || due) && (
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              {card.subjectName && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full" style={pal ? { background: pal.cardBg, color: pal.deep } : undefined}>
                  {card.subjectName}
                </span>
              )}
              {due && <span data-tone={due.tone} className={cx("text-[10px] font-black px-2 py-0.5 rounded-full", DUE_TONE[due.tone])}>{due.text}</span>}
            </div>
          )}
        </div>
        {!overlay && <div className="flex flex-col items-center gap-0.5">
          {dragHandle}
          <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
            <button type="button" onClick={() => onEdit(card)} className="text-muted hover:text-ink p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring" aria-label={`Edit ${card.title}`}><Pencil size={13} /></button>
            <button type="button" onClick={() => onRemove(card.id)} className="text-muted hover:text-focus p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring" aria-label={`Delete ${card.title}`}><X size={14} /></button>
          </div>
        </div>}
      </div>
    </div>
  );
}

function SortableCard(props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: props.card.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 };
  const handle = (
    <button type="button" className="text-muted/60 hover:text-muted cursor-grab active:cursor-grabbing p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring" {...attributes} {...listeners} aria-label={`Drag ${props.card.title}`}>
      <GripVertical size={15} />
    </button>
  );
  return <li ref={setNodeRef} style={style}><TaskCard {...props} dragHandle={handle} /></li>;
}

// The list part of a column, so a task can be dropped on an empty column too.
function ColumnDrop({ id, children, empty }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    // Room under the cards is the column's own, so "drop below the last card" is a clear target.
    <div ref={setNodeRef} className={cx("rounded-2xl transition-colors pb-6", isOver && "bg-[rgb(var(--brand)/0.06)]", empty && "min-h-[5rem]")}>
      {children}
    </div>
  );
}

// "Total 12 tasks · To do 3 left · ..." and a done bar, in one strip.
function Summary({ total, todo, doing, done, overdue }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  const Stat = ({ label, value, unit, tone }) => (
    <div className="min-w-0">
      <p className="text-[10px] font-black uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className="mt-0.5 flex items-baseline gap-1.5"><span className={`text-3xl font-black leading-none tabular-nums ${tone}`}>{value}</span><span className="text-xs font-bold text-ink">{unit}</span></p>
    </div>
  );
  return (
    <section aria-label="Assignments in numbers" className="rounded-token-lg bg-surface shadow-neu px-5 py-4 mb-4 flex flex-wrap items-center gap-x-8 gap-y-4">
      <Stat label="Total" value={total} unit="tasks" tone="text-brand-ink" />
      <Stat label="To do" value={todo} unit="left" tone="text-warn-ink" />
      <Stat label="In progress" value={doing} unit="running" tone="text-info-ink" />
      <Stat label="Done" value={done} unit="ended" tone="text-success-ink" />
      <div className="flex-1 min-w-[14rem]">
        <div className="flex justify-between text-[11px] font-black text-ink"><span>{done} of {total} done</span><span>{pct}%</span></div>
        <div className="h-3 rounded-full bg-[rgb(var(--ink)/0.06)] overflow-hidden mt-1.5" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Tasks done">
          <div className="h-full rounded-full bg-success transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1.5 flex flex-wrap gap-x-3 text-[10px] font-bold text-muted">
          <span>Done {done}</span><span>In progress {doing}</span><span>To do {todo}</span>
          {overdue > 0 && <span className="text-focus-ink">{overdue} overdue</span>}
        </p>
      </div>
    </section>
  );
}

export default function KanbanPage() {
  const { state, loading, addCard: createCard, updateCard, removeCard, moveCard, refresh } = useKanban();
  const firstLoad = useFirstLoad(loading);
  const { subjects } = useSubjects();
  const { toast } = useToast();
  const [scanOpen, setScanOpen] = useState(false);
  const scanCtx = useMemo(() => ({ subjects, cards: state.cards }), [subjects, state.cards]);
  const [filter, setFilter] = useState("all"); // a subject id, or "all"
  const [dragId, setDragId] = useState(null);

  const [newCardText, setNewCardText] = useState({});
  const [editCard, setEditCard] = useState(null);
  const [editVal, setEditVal] = useState("");
  const [editNote, setEditNote] = useState("");
  const [creating, setCreating] = useState(false);
  const [createTitle, setCreateTitle] = useState("");
  const [createCol, setCreateCol] = useState("col-todo");
  const [createSubject, setCreateSubject] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const todo = cardsByColumn(state, "col-todo");
  const doing = cardsByColumn(state, "col-doing");
  const done = cardsByColumn(state, "col-done");
  const total = state.cards.length;
  const overdue = todo.concat(doing).filter((c) => isOverdue(c, false)).length;
  const subjectById = useMemo(() => new Map(subjects.map((x) => [x.id, x])), [subjects]);
  // Filter chips: only the subjects that have tasks, by course code (the full name on hover) so they fit one row.
  const chips = useMemo(() => {
    const seen = new Map();
    state.cards.forEach((c) => {
      if (!c.subjectId || seen.has(c.subjectId)) return;
      const sub = subjectById.get(c.subjectId) || {};
      const name = c.subjectName || sub.name || "Subject";
      seen.set(c.subjectId, [sub.code || name, name]);
    });
    return [...seen.entries()].map(([id, [label, name]]) => [id, label, name]);
  }, [state.cards, subjectById]);
  const shown = (cards) => (filter === "all" ? cards : cards.filter((c) => c.subjectId === filter));
  const dragCard = dragId ? state.cards.find((c) => c.id === dragId) : null;

  function handleDragEnd(event) {
    setDragId(null);
    const to = dropTarget(state, event.active.id, event.over && event.over.id);
    if (to) moveCard(event.active.id, to.columnId, to.index);
  }

  function addCard(colId) {
    const text = (newCardText[colId] || "").trim();
    if (!text) return;
    createCard(colId, { title: text });
    setNewCardText((prev) => ({ ...prev, [colId]: "" }));
  }

  function handleCreate() {
    const title = createTitle.trim();
    if (!title) return;
    createCard(createCol, { title, subjectId: createSubject || null });
    setCreateTitle("");
    setCreateSubject("");
    setCreating(false);
  }

  function startEdit(card) {
    setEditCard(card);
    setEditVal(card.title);
    setEditNote(card.note || "");
  }

  function saveEdit() {
    if (!editCard) return;
    updateCard(editCard.id, { title: editVal, note: editNote });
    setEditCard(null);
  }

  if (firstLoad) return <div className="w-full px-3 sm:px-5 md:px-6 pb-10 pt-4"><PageLoading message="Loading your board…" /></div>;

  return (
    <div className="w-full px-3 sm:px-5 md:px-6 pb-10 pt-4">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-ink tracking-tight">Assignments</h1>
          <p className="text-muted mt-1">Plan assignments across your subjects; drag a task to move it.</p>
        </div>
        <div className="flex flex-wrap items-end justify-end gap-3 ml-auto max-w-full">
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="md" onClick={() => setScanOpen(true)} className="gap-2">
              <ScanText size={16} /> Scan assignments
            </Button>
            <Button variant="primary" size="md" onClick={() => setCreating(true)} className="gap-2">
              <Plus size={16} /> Add task
            </Button>
          </div>
          <PageMascot />
        </div>
      </header>

      <Summary total={total} todo={todo.length} doing={doing.length} done={done.length} overdue={overdue} />

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-5">
          <div role="group" aria-label="Show tasks for" className="flex flex-wrap gap-1.5">
            {[["all", "All subjects", "All subjects"], ...chips].map(([id, label, name]) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                title={name}
                onClick={() => setFilter(id)}
                className={cx(
                  "h-8 px-3 rounded-full text-xs font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring max-w-[14rem] truncate",
                  filter === id ? "bg-ink text-surface" : "bg-surface text-ink shadow-neu-sm hover:bg-surface-2",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="ml-auto text-[11px] font-bold text-muted hidden md:block">Drag a task between folders to move it</p>
        </div>
      )}

      {/* Board: a folder per column */}
      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        onDragStart={(e) => setDragId(e.active.id)}
        onDragCancel={() => setDragId(null)}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
          {state.columns.map((col) => {
            const all = cardsByColumn(state, col.id);
            const cards = shown(all);
            const meta = COLUMN[col.id] || COLUMN["col-todo"];
            const isDone = col.id === "col-done";
            return (
              <Folder
                key={col.id}
                tone={meta.tone}
                colors={PLAIN_FRONT}
                icon={<meta.Icon size={13} aria-hidden="true" />}
                label={`${col.title.toUpperCase()} · ${all.length}`}
                testId={`column-${col.id}`}
                className="min-w-0 hover-scroll-host"
                style={{ "--scroll-bar": `var(${meta.bar})` }}
              >
                <p className="text-[11px] font-bold text-muted mb-2">{meta.note}</p>
                <SortableContext items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
                  <ColumnDrop id={col.id} empty={cards.length === 0}>
                    {cards.length === 0 ? (
                      <p className="rounded-2xl bg-[rgb(var(--ink)/0.03)] px-3 py-5 text-center text-xs font-bold text-muted">
                        {filter !== "all" && all.length ? "Nothing for this subject here." : col.id === "col-doing" ? "Nothing running. Drag a task here when you start it." : "No tasks"}
                      </p>
                    ) : (
                      <div className="relative">
                      <ul
                        data-testid={`list-${col.id}`}
                        data-scroll-list=""
                        className="hover-scroll grid gap-2 overflow-y-auto overscroll-contain pr-2 -mr-2 py-0.5"
                        style={{ maxHeight: LIST_MAX }}
                        aria-label={`${col.title} tasks`}
                      >
                        {cards.map((card) => (
                          <SortableCard
                            key={card.id}
                            card={card}
                            subject={subjectById.get(card.subjectId)}
                            done={isDone}
                            onEdit={startEdit}
                            onRemove={(id) => removeCard(id)}
                          />
                        ))}
                      </ul>
                      {cards.length > 4 && (
                        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-transparent to-[rgb(var(--surface))] transition-opacity duration-300 group-hover:opacity-0 group-focus-within:opacity-0" />
                      )}
                      </div>
                    )}
                  </ColumnDrop>
                </SortableContext>

                <div className="flex gap-1.5 mt-2.5">
                  <Input
                    value={newCardText[col.id] || ""}
                    onChange={(e) => setNewCardText((prev) => ({ ...prev, [col.id]: e.target.value }))}
                    placeholder="+ Add a task"
                    aria-label={`Add a task to ${col.title}`}
                    onKeyDown={(e) => e.key === "Enter" && addCard(col.id)}
                    className="py-2 px-3 text-sm"
                  />
                  <Button size="sm" variant="primary" onClick={() => addCard(col.id)} aria-label={`Add to ${col.title}`}><Plus size={15} /></Button>
                </div>
              </Folder>
            );
          })}
        </div>
        <DragOverlay>
          {dragCard ? (
            <div aria-hidden="true">
            <TaskCard card={dragCard} subject={subjectById.get(dragCard.subjectId)} done={dragCard.columnId === "col-done"} onEdit={() => {}} onRemove={() => {}} overlay />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Create modal */}
      {creating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgb(var(--ink)/0.25)] backdrop-blur-sm p-4" onClick={() => setCreating(false)}>
          <Card className="w-full max-w-sm max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-black uppercase tracking-wider text-muted mb-3">New task</h3>
            <div className="space-y-2.5">
              <Input value={createTitle} onChange={(e) => setCreateTitle(e.target.value)} placeholder="Task title…" autoFocus onKeyDown={(e) => e.key === "Enter" && handleCreate()} />
              <select
                value={createCol}
                onChange={(e) => setCreateCol(e.target.value)}
                className="w-full rounded-token-md bg-surface text-ink shadow-neu-inset outline-none font-medium py-3 px-4 appearance-none cursor-pointer focus:ring-2 focus:ring-focus-ring"
              >
                {state.columns.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <select
                value={createSubject}
                onChange={(e) => setCreateSubject(e.target.value)}
                className="w-full rounded-token-md bg-surface text-ink shadow-neu-inset outline-none font-medium py-3 px-4 appearance-none cursor-pointer focus:ring-2 focus:ring-focus-ring"
              >
                <option value="">No subject</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <div className="flex gap-2 justify-end pt-1">
                <Button variant="ghost" onClick={() => setCreating(false)}>Cancel</Button>
                <Button variant="primary" onClick={handleCreate}>Add task</Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Edit modal */}
      {editCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgb(var(--ink)/0.25)] backdrop-blur-sm p-4" onClick={() => setEditCard(null)}>
          <Card className="w-full max-w-sm max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-black uppercase tracking-wider text-muted mb-3">Edit card</h3>
            <div className="space-y-2.5">
              <Input value={editVal} onChange={(e) => setEditVal(e.target.value)} placeholder="Card title…" autoFocus />
              <Input value={editNote} onChange={(e) => setEditNote(e.target.value)} placeholder="Note (optional)" />
              <div className="flex gap-2 justify-end pt-1">
                <Button variant="ghost" onClick={() => setEditCard(null)}>Cancel</Button>
                <Button variant="primary" onClick={saveEdit}>Save</Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      <ScanImportModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        kind={assignmentsScan}
        ctx={scanCtx}
        onDone={async (summary) => { await refresh(); if (summary) toast(summary, { tone: "success" }); }}
      />
    </div>
  );
}

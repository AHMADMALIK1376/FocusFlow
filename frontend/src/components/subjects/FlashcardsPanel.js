import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Layers } from "lucide-react";
import { Button, Input, Badge } from "../ui";
import { Folder } from "../dashboard/folder/Folder";
import { PanelLoading, useFirstLoad } from "../common/LoadingSpinner";

// One subject's flashcard decks, in a folder. The page owns the data (useDecks).
export default function FlashcardsPanel({ subjectId, decksData }) {
  const navigate = useNavigate();
  const { decks, loading, createDeck } = decksData;
  const firstLoad = useFirstLoad(loading);
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);

  async function add() {
    if (!name.trim()) return;
    setAdding(true);
    try {
      const id = await createDeck({ name: name.trim(), subjectId });
      setName("");
      navigate(`/flashcards/${id}`);
    } finally {
      setAdding(false);
    }
  }

  return (
    <Folder
      testId="flashcards-folder"
      tone="sage"
      icon={<Layers size={13} strokeWidth={2.4} />}
      label="Flashcards"
      badge={<button type="button" onClick={() => navigate("/flashcards")} className="-my-1 min-h-6 rounded-full px-2 py-1 text-[10px] font-black text-success-ink hover:bg-[rgb(var(--success)/0.14)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">All decks</button>}
    >
      {firstLoad ? (
        <PanelLoading message="Loading decks…" />
      ) : decks.length === 0 ? (
        <div className="mb-3"><p className="text-sm font-black text-ink">No decks yet</p><p className="text-xs text-muted mt-0.5">Make a deck to revise this subject between classes.</p></div>
      ) : (
        <ul className="divide-y divide-[rgb(var(--ink)/0.07)] mb-3 max-h-64 overflow-y-auto pr-1">
          {decks.map((d) => (
            <li key={d.id} onClick={() => navigate(`/flashcards/${d.id}`)} className="flex items-center gap-3 py-2.5 cursor-pointer hover:bg-surface-2 -mx-2 px-2 rounded-token-md transition-colors">
              <Layers size={18} strokeWidth={1.75} className="text-brand" />
              <div className="flex-1 min-w-0">
                <p className="font-bold text-ink text-sm truncate">{d.name}</p>
                <p className="text-xs text-muted">{d.cardCount} card{d.cardCount === 1 ? "" : "s"}</p>
              </div>
              {d.dueCount > 0 && <Badge tone="focus">{d.dueCount} due</Badge>}
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New deck name…" aria-label="New deck name" onKeyDown={(e) => e.key === "Enter" && add()} className="!py-2.5 !px-3.5 text-sm !rounded-xl !shadow-none" />
        <Button variant="primary" size="sm" onClick={add} disabled={adding || !name.trim()} className="shrink-0 gap-1"><Plus size={14} /> Add</Button>
      </div>
    </Folder>
  );
}

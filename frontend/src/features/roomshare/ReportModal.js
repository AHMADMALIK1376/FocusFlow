import React, { useState } from 'react';
import { Button, Modal, Switch } from '../../components/ui';
import { roomShareAPI } from '../../services/api';

const REASONS = [['rude', 'Rude or bullying'], ['unsafe', 'Not safe or not decent'], ['spam', 'Spam or a trick link'], ['stolen', 'Someone else owns this'], ['other', 'Something else']];

export default function ReportModal({ roomId, owner, onClose, onDone }) {
  const [reason, setReason] = useState(null);
  const [block, setBlock] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    try { await roomShareAPI.report(roomId, { reason, block }); onDone(block); } catch (e) { setProblem(e.message); setBusy(false); }
  }

  return (
    <Modal open onClose={onClose} title="Report this" trapFocus>
      <p className="-mt-3 text-sm text-muted">{owner} won't know it was you.</p>
      <fieldset className="mt-4 space-y-2">
        <legend className="font-black text-ink mb-2">What is wrong with it?</legend>
        {REASONS.map(([id, label]) => (
          <label key={id} className="flex items-center gap-3 min-h-[44px] px-4 rounded-2xl bg-surface-2 text-sm font-bold text-ink cursor-pointer">
            <input type="radio" name="reason" checked={reason === id} onChange={() => setReason(id)} className="w-4 h-4 accent-[rgb(var(--brand))]" />{label}
          </label>
        ))}
      </fieldset>
      <div className="flex items-center gap-3 mt-4">
        <div className="flex-1"><p className="font-black text-ink">Block {owner} too</p><p className="text-xs text-muted">You will not see each other in Room share.</p></div>
        <Switch checked={block} onChange={setBlock} label={`Block ${owner}`} />
      </div>
      {problem && <p role="alert" className="mt-4 text-sm font-bold text-focus-ink">{problem}</p>}
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={send} disabled={busy || (!reason && !block)}>{reason ? 'Send report' : block ? `Block ${owner}` : 'Send report'}</Button>
      </div>
    </Modal>
  );
}

import React, { useState } from 'react';
import { del } from '@/lib/api';
import { useAction } from '@/lib/data';
import { afterChange } from '@/lib/save';
import { ConfirmDelete } from './Sheet';
import { useToast } from './Toast';

// A question before something is deleted. what: { title, text, path } or null.
export default function useRemove() {
  const toast = useToast();
  const [what, setWhat] = useState(null);
  const remove = useAction(async () => { await del(what.path); setWhat(null); afterChange(); toast('Deleted'); });
  return [setWhat, <ConfirmDelete key="ask" open={what} onClose={() => setWhat(null)} title={what?.title} text={what?.text || 'This cannot be undone.'} onConfirm={() => remove.run()} busy={remove.busy} error={remove.error} />];
}

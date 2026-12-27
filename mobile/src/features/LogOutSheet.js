// "Log out?", asked from Settings and from the sidebar.
import React from 'react';
import { useAction } from '@/lib/data';
import { useSession } from '@/lib/session';
import { AskSheet } from '@/ui/Sheet';

export default function LogOutSheet({ open, onClose }) {
  const out = useAction(useSession().signOut);
  return <AskSheet open={open} onClose={onClose} title="Log out?" text="Your data stays safe in your account." stay="Stay logged in" leave="Log out" onLeave={out.run} busy={out.busy} error={out.error} />;
}

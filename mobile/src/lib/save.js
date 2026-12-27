import { refresh } from './data';
import { syncReminders } from './notifications';

// After anything is added, changed or deleted: new numbers on screen, and this phone's reminders to match.
export function afterChange() {
  const done = refresh();
  syncReminders();
  return done;
}

import { useToast } from '@/ui/Toast';
import { api, put } from './api';
import { patchData } from './data';
import { afterChange } from './save';
import { isDone } from './study';

// Ticking an exam or an assignment off, or back on. It shows at once, and goes back if the server did not get it.
export function useTickExam() {
  const toast = useToast();
  return async (x) => {
    const want = !x.isDone;
    const show = (on) => patchData('/exams', (all) => all.map((e) => (e.id === x.id ? { ...e, isDone: on } : e)));
    show(want);
    try {
      // The server can only flip it, and this may be a saved copy, so look at its own first.
      const fresh = (await api('/exams')).find((e) => e.id === x.id);
      if (fresh && Boolean(fresh.isDone) !== want) await put(`/exams/${x.id}/toggle`);
      afterChange();
    } catch (e) { show(!want); toast(e.message, { tone: 'focus' }); }
  };
}

export function useTickAssignment() {
  const toast = useToast();
  return async (a) => {
    const from = a.columnId;
    const show = (columnId) => patchData('/assignments', (all) => all.map((x) => (x.id === a.id ? { ...x, columnId } : x)));
    const to = isDone(a) ? 'col-todo' : 'col-done';
    show(to);
    try { await put(`/assignments/${a.id}/move`, { columnId: to, order: a.order || 0 }); afterChange(); } catch (e) { show(from); toast(e.message, { tone: 'focus' }); }
  };
}

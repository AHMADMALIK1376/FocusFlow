// Someone who scans a room's QR code while signed out must land on the code page after signing in, not on the
// dashboard. Kept for this tab only, and for as long as signing in or signing up could take.
const KEY = 'focusflow:after-sign-in';
const KEEP_MS = 30 * 60 * 1000;
const CODE_MS = 25 * 1000; // after this the scanned code is old, so the page opens without it

export function rememberPage({ pathname, search }) {
  if (pathname !== '/room-share/join') return;
  try { window.sessionStorage.setItem(KEY, JSON.stringify({ page: pathname + (search || ''), at: Date.now() })); } catch { /* storage blocked */ }
}

export function pageAfterSignIn() {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(KEY) || 'null');
    const age = saved ? Date.now() - saved.at : KEEP_MS;
    if (age < KEEP_MS) return age < CODE_MS ? saved.page : saved.page.split('?')[0];
  } catch { /* storage blocked */ }
  return '/dashboard';
}

export function forgetPage() {
  try { window.sessionStorage.removeItem(KEY); } catch { /* storage blocked */ }
}

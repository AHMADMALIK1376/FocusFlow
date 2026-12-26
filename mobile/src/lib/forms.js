// Checks for what people type. Each returns '' when it is fine, or what to fix.
export const emailProblem = (v) => (!String(v).trim() ? 'Type your email' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim()) ? '' : 'Check your email address');
export const newPasswordProblem = (v) => (String(v).length >= 8 ? '' : 'Use at least 8 characters');
// Capitals are kept: the server compares emails exactly, as the web app sent them at sign-up.
export const cleanEmail = (v) => String(v || '').trim();

// "8", "8.5", "" → a number or null. Accepts a comma as the decimal point.
export function toNumber(v) {
  const s = String(v ?? '').trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// How many digits the server's emailed codes have (generateVerificationCode in backend/services/emailService.js).
export const CODE_LENGTH = 4;

// What is wrong with a class time: no start, or an end that is not after it.
export const slotProblem = (x) => (!x.start ? 'Pick a start time' : x.end && x.end <= x.start ? 'Ends before it starts' : '');

// The subjects to pick from in a form: this term's, and the one already chosen (`keep`) even if it is archived.
export const subjectOptions = (subjects, keep) => [
  { value: null, label: 'No subject' },
  ...(subjects || []).filter((s) => !s.isArchived || s.id === keep).map((s) => ({ value: s.id, label: s.name })),
];

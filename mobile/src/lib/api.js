// Talks to the same FocusFlow server and database as the web app.
// The sign-in is the server's HttpOnly cookie. Android stores it and sends it by itself, so no
// code here ever sees it. X-Requested-With is the guard the server asks for on every change.
import Constants from 'expo-constants';

export const API_URL = `${process.env.EXPO_PUBLIC_API_ORIGIN || Constants.expoConfig?.extra?.apiOrigin || 'https://focus-flow-two-pi.vercel.app'}/api`;

// The free server sleeps when nobody uses it and can take up to a minute to wake.
export const TIMEOUT_MS = 70000;
const SESSION_OVER = ['USER_NOT_FOUND', 'TOKEN_EXPIRED', 'INVALID_TOKEN', 'NO_TOKEN'];

// kind: 'offline' | 'timeout' | 'server' (no usable answer) | 'signedOut' | 'request' (the server said no)
export class ApiError extends Error {
  constructor(kind, message, extra = {}) {
    super(message);
    this.kind = kind;
    Object.assign(this, extra);
  }
}

let onSessionOver = null;
export const setSessionOverHandler = (fn) => { onSessionOver = fn; };

async function raw(path, { method = 'GET', body, timeout = TIMEOUT_MS } = {}) {
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, timeout);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method,
      credentials: 'include',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'FocusFlow' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* an HTML error page from the host */ }
    return { status: res.status, ok: res.ok, data };
  } catch {
    if (timedOut) throw new ApiError('timeout', 'The server took too long to respond. Please try again.');
    throw new ApiError('offline', 'No internet connection. Check your Wi-Fi or mobile data, then try again.');
  } finally {
    clearTimeout(timer);
  }
}

// "NO_TOKEN" can be a one-off, so ask the server once whether the session is alive before ending it.
// true: alive. false: the server confirms it is over. null: could not tell, so nobody is signed out on a guess.
async function sessionStillValid() {
  try {
    const { ok, status } = await raw('/auth/me');
    if (ok) return true;
    return status === 401 ? false : null;
  } catch { return null; }
}

export async function api(path, options = {}, retried = false) {
  const { status, ok, data } = await raw(path, options);
  if (ok && data !== null) return data;
  if (ok || status >= 500) {
    throw new ApiError('server', status === 500 && data?.error ? data.error : 'Our server is not answering right now. Your data is safe, try again soon.', { status });
  }
  if (status === 401 && SESSION_OVER.includes(data?.code) && !options.signedOut) {
    if (data.code === 'NO_TOKEN' && !retried) {
      const alive = await sessionStillValid();
      if (alive === true) return api(path, options, true);
      if (alive === null) throw new ApiError('server', 'Our server is not answering right now. Your data is safe, try again soon.', { status });
    }
    onSessionOver?.(data.code);
    throw new ApiError('signedOut', 'Please log in again.', { status, code: data.code });
  }
  throw new ApiError('request', data?.error || data?.message || 'Something went wrong.', {
    status, code: data?.code, requiresVerification: Boolean(data?.requiresVerification), email: data?.email,
  });
}

const send = (method) => (path, body = {}) => api(path, { method, body });
export const post = send('POST');
export const put = send('PUT');
export const del = (path) => api(path, { method: 'DELETE' });
// Calls made while signed out: a 401 there means a wrong password, not an ended session.
export const authPost = (path, body) => api(`/auth${path}`, { method: 'POST', body, signedOut: true });

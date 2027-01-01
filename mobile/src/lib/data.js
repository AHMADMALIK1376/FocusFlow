// Reads from the server, shared between screens. Each path is fetched once, kept in memory, and a
// copy is saved on the phone so the last known data still shows with no internet.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api } from './api';
import { readJson, writeJson, removeWhere } from './storage';

const FRESH_MS = 20000; // a screen opened again within this time does not ask the server again
const store = new Map(); // path -> { data, error, at, savedAt, loading, promise }
const listeners = new Set();
let generation = 0; // goes up on sign-out, so a late answer never lands in the next account

const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
const EMPTY = {};
const get = (path) => store.get(path) || EMPTY;
const set = (path, patch) => { store.set(path, { ...get(path), ...patch }); emit(); };

async function restore(path) {
  if (store.has(path)) return;
  store.set(path, EMPTY);
  const gen = generation;
  const saved = await readJson(`data:${path}`);
  if (saved && gen === generation && get(path).data === undefined) set(path, { data: saved.data, savedAt: saved.at });
}

export function load(path, { force = false } = {}) {
  const cur = get(path);
  if (cur.promise && !force) return cur.promise;
  if (!force && cur.at && Date.now() - cur.at < FRESH_MS) return Promise.resolve(cur.data);
  const gen = generation;
  const isLatest = () => gen === generation && get(path).promise === promise; // a forced reload overtakes an older one
  const promise = api(path)
    .then((data) => {
      if (!isLatest()) return data;
      const at = Date.now();
      set(path, { data, error: null, at, savedAt: at, promise: null });
      writeJson(`data:${path}`, { data, at });
      return data;
    })
    .catch((error) => {
      if (isLatest()) set(path, { error, promise: null });
      throw error;
    });
  set(path, { promise });
  return promise;
}

// After a change: everything on screen is asked for again, the rest the next time it is opened.
const mounted = new Map();
export async function refresh() {
  for (const [path, v] of store) store.set(path, { ...v, at: 0 });
  await Promise.all([...mounted.keys()].map((p) => load(p, { force: true }).catch(() => {})));
}

export async function clearData() {
  generation += 1;
  store.clear();
  emit();
  await removeWhere('data:');
}

// Changes what is on screen at once, before the server has answered.
export const patchData = (path, fn) => { const cur = get(path); if (cur.data !== undefined) set(path, { data: fn(cur.data) }); };

// What is already here for a path, without asking the server for it.
export const usePeek = (path) => useSyncExternalStore(subscribe, () => get(path).data, () => undefined);

export function useData(path) {
  const state = useSyncExternalStore(subscribe, () => (path ? get(path) : EMPTY), () => EMPTY);
  useEffect(() => {
    if (!path) return undefined;
    mounted.set(path, (mounted.get(path) || 0) + 1);
    restore(path).then(() => load(path).catch(() => {}));
    return () => { const n = mounted.get(path) - 1; if (n) mounted.set(path, n); else mounted.delete(path); };
  }, [path]);
  useFocusEffect(useCallback(() => { if (path && get(path).at !== undefined) load(path).catch(() => {}); }, [path]));
  const reload = useCallback(() => load(path, { force: true }).catch(() => {}), [path]);
  const error = state.error || null;
  return {
    data: state.data,
    error: state.data === undefined ? error : null, // nothing to show
    stale: state.data === undefined ? null : error, // showing the saved copy
    loading: state.data === undefined && !error,
    refreshing: Boolean(state.promise),
    savedAt: state.savedAt,
    reload,
  };
}

// Several paths at once: loading until all have something to show; the error only when one has nothing.
// `extra` paths are nice to have: the screen still shows when one of them fails.
// `later` paths are for what is further down the screen: asked for only once the first ones are here, and never waited
// for. `late` has each one's { loading, error, reload }, for <Part> to show.
export function useAll(paths, extra = {}, later = {}) {
  const first = Object.entries({ ...paths, ...extra });
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the same paths, in the same order, on every render
  const results = first.map(([, p]) => useData(p));
  const loading = results.some((r) => r.loading);
  const ready = !loading && !results.slice(0, Object.keys(paths).length).some((r) => r.data === undefined);
  // eslint-disable-next-line react-hooks/rules-of-hooks -- as above
  const rest = Object.entries(later).map(([k, p]) => [k, useData(ready ? p : null)]);
  const list = first;
  const needed = results.slice(0, Object.keys(paths).length);
  const out = {};
  list.forEach(([k], i) => { out[k] = results[i].data; });
  rest.forEach(([k, r]) => { out[k] = r.data; });
  return {
    ...out,
    loading,
    late: Object.fromEntries(rest.map(([k, r]) => [k, { loading: r.data === undefined && !r.error, error: r.error, reload: r.reload }])),
    error: needed.find((r) => r.error)?.error || null,
    stale: needed.find((r) => r.stale)?.stale || null,
    savedAt: Math.min(...needed.map((r) => r.savedAt || Infinity)),
    refreshing: results.some((r) => r.refreshing),
    reload: () => Promise.all([...results, ...rest.map(([, r]) => r)].map((r) => r.reload())),
  };
}

// Runs a change, then refreshes. { run, busy, error }
export function useAction(fn) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const latest = useRef(fn);
  useEffect(() => { latest.current = fn; });
  const lock = useRef(false);
  const run = useCallback(async (...args) => {
    if (lock.current) return undefined; // a double tap never saves twice
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const out = await latest.current(...args);
      return out === undefined ? true : out;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);
  return { run, busy, error, setError };
}

// Coming back to the app refreshes what is on screen; also ticks the clock for "on now".
export function useNow(everyMs = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), everyMs);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { setNow(new Date()); refresh(); } });
    return () => { clearInterval(t); sub.remove(); };
  }, [everyMs]);
  return now;
}

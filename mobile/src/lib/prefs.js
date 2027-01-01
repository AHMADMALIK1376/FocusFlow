// The account's preferences: name shown, university, study buddy and workspaces. The same saved
// object the web app uses (its shape and its clean-up rules come from the web's own code), so a
// change here shows there. Fields this app does not know are kept as they are.
import { useCallback, useMemo } from 'react';
import { migratePreferences } from '@web/preferences/migrate';
import { makeDashboard } from '@web/preferences/dashboards';
import { api, put } from './api';
import { load, patchData, useData } from './data';

const PATH = '/preferences';

export const PROGRAMS = ['BS Computer Science', 'BS Software Engineering', 'BS Data Science', 'BBA', 'Other'];
export const SEMESTERS = Array.from({ length: 8 }, (_, i) => `Semester ${i + 1}`);

export function usePrefs() {
  const { data, loading, error, reload } = useData(PATH);
  const prefs = useMemo(() => migratePreferences(data?.data ?? null), [data]);

  // Reads the newest copy first: the web may have changed it since this phone last looked.
  const update = useCallback(async (fn) => {
    const latest = await api(PATH);
    const before = migratePreferences(latest?.data ?? null);
    const next = fn(before);
    if (next !== before) await put(PATH, { data: next });
    patchData(PATH, () => ({ data: next }));
    load(PATH, { force: true }).catch(() => {});
    return next;
  }, []);

  return { prefs, known: Boolean(data), loading, error, reload, update };
}

export const activeWorkspace = (prefs) => prefs.dashboards.find((d) => d.id === prefs.activeDashboardId) || prefs.dashboards[0];

export const setProfile = (patch) => (p) => ({ ...p, profile: { ...p.profile, ...patch } });

export const switchWorkspace = (id) => (p) => (p.dashboards.some((d) => d.id === id) ? { ...p, activeDashboardId: id } : p);

export const renameWorkspace = (id, name) => (p) => ({
  ...p,
  dashboards: p.dashboards.map((d) => (d.id === id ? { ...d, name: name.trim() || d.name } : d)),
});

export const addWorkspace = (name) => (p) => {
  const d = makeDashboard(name.trim());
  return { ...p, dashboards: [...p.dashboards, d], activeDashboardId: d.id };
};

// "BS Computer Science · Semester 5", from the first-time set-up.
export const studyLine = (profile) => [profile.program, profile.semester].filter(Boolean).join(' · ');

import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import storage from '../storage/storageAdapter';
import { useServerSync } from './useServerSync';
import { AUTH_EVENT, getToken } from '../services/api';
import { segmentFromAge } from './segment';
import { migratePreferences, sanitizeSubjectsView, sanitizeFocusGoal } from './migrate';
import { DEFAULT_THEME, sanitizeTheme } from '../design/theme/theme';
import { readDeviceTheme, writeDeviceTheme, pickShownTheme } from '../design/theme/deviceTheme';
import {
  addDashboard,
  deleteDashboard,
  renameDashboard,
  setActiveDashboard,
  updateDashboardPatch,
} from './dashboards';

const PreferencesContext = createContext(null);
const KEY = 'preferences';

// Still export DEFAULT_PROFILE and DEFAULT_DASHBOARD for backwards-compat imports
export { DEFAULT_PROFILE } from './migrate';
export { DEFAULT_WIDGET_ORDER, DEFAULT_WIDGET_ENABLED } from './dashboards';

// Legacy alias so any existing code that imports DEFAULT_DASHBOARD still works
export const DEFAULT_DASHBOARD = {
  order: ['goals', 'uniCalendar', 'dailyTimetable', 'academic', 'focus'],
  enabled: {
    goals: true,
    uniCalendar: true,
    dailyTimetable: true,
    academic: true,
    focus: true,
    tasks: false,
    attendance: false,
  },
};

function load() {
  return storage.get(KEY, null);
}

export function PreferencesProvider({ children }) {
  const [state, setState] = useState(() => migratePreferences(load()));
  // Colours being tried in the editor: shown, but never stored or synced.
  const [themePreview, setThemePreview] = useState(null);
  const [signedIn, setSignedIn] = useState(() => !!getToken());
  // The theme this browser remembers for the sign-in page (see design/theme/deviceTheme.js).
  const [deviceTheme, setDeviceTheme] = useState(() => readDeviceTheme());

  // Persist whole v3 object whenever state changes
  useEffect(() => {
    storage.set(KEY, state);
  }, [state]);

  // ...and keep a copy on the student's account, so it follows them to any device.
  const accountLoaded = useServerSync(state, setState, KEY);
  const own = signedIn && accountLoaded;

  // While signed in and loaded, this browser remembers the account's theme (or forgets it when it is the default).
  useEffect(() => {
    if (own) setDeviceTheme(writeDeviceTheme(state.theme));
  }, [own, state.theme]);

  // shownTheme: what is painted. Signed in and loaded: the account theme. Otherwise the theme
  // this browser remembers (so the sign-in page keeps the last student's colours), else the saved one.
  const shownTheme = useMemo(
    () => pickShownTheme({ own, theme: state.theme, deviceTheme }),
    [own, state.theme, deviceTheme]
  );

  // Signing out resets the saved preferences (useServerSync); drop any colour preview too.
  // The sign-in page then shows the colours this browser remembers (shownTheme).
  useEffect(() => {
    const onAuth = (e) => {
      setSignedIn(!!(e.detail && e.detail.signedIn));
      if (!(e.detail && e.detail.signedIn)) setThemePreview(null);
    };
    window.addEventListener(AUTH_EVENT, onAuth);
    return () => window.removeEventListener(AUTH_EVENT, onAuth);
  }, []);

  // ── Derived: active dashboard ─────────────────────────────────────────────
  const activeDashboard = useMemo(() => {
    const found = state.dashboards.find((d) => d.id === state.activeDashboardId);
    return found || state.dashboards[0];
  }, [state.dashboards, state.activeDashboardId]);

  // ── Profile ───────────────────────────────────────────────────────────────
  const updateProfile = useCallback((patch) => {
    setState((prev) => {
      const next = { ...prev.profile, ...patch };
      if ('age' in patch) next.segment = segmentFromAge(next.age);
      return { ...prev, profile: next };
    });
  }, []);

  // ── Onboarding ────────────────────────────────────────────────────────────
  const completeOnboarding = useCallback(() => {
    setState((prev) => ({ ...prev, onboardingComplete: true }));
  }, []);

  // ── Dashboard CRUD ────────────────────────────────────────────────────────
  const createDashboard = useCallback((name) => {
    setState((prev) => {
      const slice = addDashboard(
        { dashboards: prev.dashboards, activeDashboardId: prev.activeDashboardId },
        name
      );
      return { ...prev, ...slice };
    });
  }, []);

  const removeDashboard = useCallback((id) => {
    setState((prev) => {
      const slice = deleteDashboard(
        { dashboards: prev.dashboards, activeDashboardId: prev.activeDashboardId },
        id
      );
      return { ...prev, ...slice };
    });
  }, []);

  const renameDashboardCb = useCallback((id, name) => {
    setState((prev) => {
      const slice = renameDashboard(
        { dashboards: prev.dashboards, activeDashboardId: prev.activeDashboardId },
        id,
        name
      );
      return { ...prev, dashboards: slice.dashboards };
    });
  }, []);

  const switchDashboard = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      activeDashboardId: setActiveDashboard(
        { dashboards: prev.dashboards, activeDashboardId: prev.activeDashboardId },
        id
      ).activeDashboardId,
    }));
  }, []);

  const updateActiveDashboard = useCallback((patch) => {
    setState((prev) => {
      const slice = updateDashboardPatch(
        { dashboards: prev.dashboards, activeDashboardId: prev.activeDashboardId },
        prev.activeDashboardId,
        patch
      );
      return { ...prev, dashboards: slice.dashboards };
    });
  }, []);

  // ── Widget helpers (operate on active dashboard) ──────────────────────────
  const toggleWidget = useCallback((id) => {
    setState((prev) => {
      const active = prev.dashboards.find((d) => d.id === prev.activeDashboardId) || prev.dashboards[0];
      const newEnabled = {
        ...active.widgets.enabled,
        [id]: !active.widgets.enabled[id],
      };
      const slice = updateDashboardPatch(
        { dashboards: prev.dashboards, activeDashboardId: prev.activeDashboardId },
        active.id,
        { widgets: { ...active.widgets, enabled: newEnabled } }
      );
      return { ...prev, dashboards: slice.dashboards };
    });
  }, []);

  const reorderWidgets = useCallback((order) => {
    setState((prev) => {
      const active = prev.dashboards.find((d) => d.id === prev.activeDashboardId) || prev.dashboards[0];
      const slice = updateDashboardPatch(
        { dashboards: prev.dashboards, activeDashboardId: prev.activeDashboardId },
        active.id,
        { widgets: { ...active.widgets, order } }
      );
      return { ...prev, dashboards: slice.dashboards };
    });
  }, []);

  // ── Legacy: updateDashboard (kept for any remaining callers) ──────────────
  const updateDashboard = useCallback((patch) => {
    // Treat patch as a widgets-level patch for backward compat
    setState((prev) => {
      const active = prev.dashboards.find((d) => d.id === prev.activeDashboardId) || prev.dashboards[0];
      const slice = updateDashboardPatch(
        { dashboards: prev.dashboards, activeDashboardId: prev.activeDashboardId },
        active.id,
        { widgets: { ...active.widgets, ...patch } }
      );
      return { ...prev, dashboards: slice.dashboards };
    });
  }, []);

  // ── Colour theme ──────────────────────────────────────────────────────────
  const setTheme = useCallback((next) => {
    const clean = sanitizeTheme(next);
    if (!clean) return false;
    setThemePreview(null);
    setState((prev) => ({ ...prev, theme: clean }));
    return true;
  }, []);

  const resetTheme = useCallback(() => {
    setThemePreview(null);
    setState((prev) => ({ ...prev, theme: { ...DEFAULT_THEME } }));
  }, []);

  // previewTheme(null) ends the preview.
  const previewTheme = useCallback((next) => {
    if (next == null) {
      setThemePreview(null);
      return true;
    }
    const clean = sanitizeTheme(next);
    if (!clean) return false;
    setThemePreview(clean);
    return true;
  }, []);

  // ── Subjects page view (cube or table) ────────────────────────────────────
  const setSubjectsView = useCallback((view) => {
    setState((prev) => ({ ...prev, subjectsView: sanitizeSubjectsView(view) }));
  }, []);

  // ── Deep Flow daily focus goal (minutes) ──────────────────────────────────
  const setFocusGoal = useCallback((minutes) => {
    setState((prev) => ({ ...prev, focusGoalMinutes: sanitizeFocusGoal(minutes) }));
  }, []);

  // ── Reset ─────────────────────────────────────────────────────────────────
  const resetPreferences = useCallback(() => {
    storage.remove(KEY);
    setThemePreview(null);
    setState(migratePreferences(null));
  }, []);

  const value = useMemo(
    () => ({
      // Profile
      profile: state.profile,
      updateProfile,
      // Onboarding
      onboardingComplete: state.onboardingComplete,
      completeOnboarding,
      // Multi-dashboard
      dashboards: state.dashboards,
      activeDashboardId: state.activeDashboardId,
      activeDashboard,
      createDashboard,
      removeDashboard,
      renameDashboard: renameDashboardCb,
      switchDashboard,
      updateActiveDashboard,
      // Widget helpers
      toggleWidget,
      reorderWidgets,
      // Legacy compat
      dashboard: activeDashboard ? activeDashboard.widgets : DEFAULT_DASHBOARD,
      updateDashboard,
      // Colour theme
      theme: state.theme,
      shownTheme,
      themePreview,
      setTheme,
      resetTheme,
      previewTheme,
      // Subjects page view
      subjectsView: sanitizeSubjectsView(state.subjectsView),
      setSubjectsView,
      // Deep Flow daily goal
      focusGoalMinutes: sanitizeFocusGoal(state.focusGoalMinutes),
      setFocusGoal,
      // Reset
      resetPreferences,
    }),
    [
      state.profile,
      state.onboardingComplete,
      state.dashboards,
      state.activeDashboardId,
      activeDashboard,
      updateProfile,
      completeOnboarding,
      createDashboard,
      removeDashboard,
      renameDashboardCb,
      switchDashboard,
      updateActiveDashboard,
      toggleWidget,
      reorderWidgets,
      updateDashboard,
      state.theme,
      shownTheme,
      themePreview,
      setTheme,
      resetTheme,
      previewTheme,
      state.subjectsView,
      setSubjectsView,
      state.focusGoalMinutes,
      setFocusGoal,
      resetPreferences,
    ]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export { PreferencesContext };

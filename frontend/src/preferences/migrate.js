/**
 * Migration: converts any prior persisted preferences value (null, v1, v2 or v3)
 * to the current v3 schema (v3 adds the colour theme).
 *
 * This function is PURE and IDEMPOTENT — safe to call multiple times.
 */
import {
  makeId,
  makeDashboard,
  DEFAULT_WIDGET_ORDER,
  DEFAULT_WIDGET_ENABLED,
} from './dashboards';
import { DEFAULT_THEME, sanitizeTheme } from '../design/theme/theme';

export const SCHEMA_VERSION = 3;

// Which view of the Subjects page the student chose: the week's timetable or the periodic table.
// An optional key added without a new schema version, so a device that has not updated yet
// still reads the same saved object (an unknown key is simply ignored there).
// The cube was replaced by the timetable (Dec 2026); a saved 'cube' now opens the timetable.
export const SUBJECTS_VIEWS = ['timetable', 'table'];
export const DEFAULT_SUBJECTS_VIEW = 'timetable';
export const sanitizeSubjectsView = (v) => (SUBJECTS_VIEWS.includes(v) ? v : DEFAULT_SUBJECTS_VIEW);

// The student's daily focus goal on the Deep Flow page, in minutes. Optional like subjectsView
// (no new schema version). Whole minutes from 15 minutes to 12 hours; anything else is the default.
export const DEFAULT_FOCUS_GOAL = 120;
export const sanitizeFocusGoal = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 15 && n <= 720 ? n : DEFAULT_FOCUS_GOAL;
};

export const DEFAULT_PROFILE = {
  displayName: '',
  username: '',
  university: '',
  dob: '',
  age: null,
  gender: '',
  role: '',
  segment: 'Unknown',
  email: '',
  phone: '',
  pronouns: '',
  profession: '',
};

function freshV3() {
  const db = makeDashboard('My Dashboard');
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: { ...DEFAULT_PROFILE },
    onboardingComplete: false,
    activeDashboardId: db.id,
    dashboards: [db],
    theme: { ...DEFAULT_THEME },
    subjectsView: DEFAULT_SUBJECTS_VIEW,
    focusGoalMinutes: DEFAULT_FOCUS_GOAL,
  };
}

export function migratePreferences(stored) {
  // null / undefined → fresh default
  if (stored == null) {
    return freshV3();
  }

  // Already v2 or v3 → keep it (fill any missing keys defensively)
  if (stored.schemaVersion === 2 || stored.schemaVersion === 3) {
    const result = { ...stored };
    result.schemaVersion = SCHEMA_VERSION;
    result.theme = sanitizeTheme(stored.theme) || { ...DEFAULT_THEME };
    result.subjectsView = sanitizeSubjectsView(stored.subjectsView);
    result.focusGoalMinutes = sanitizeFocusGoal(stored.focusGoalMinutes);
    if (!result.profile) result.profile = { ...DEFAULT_PROFILE };
    else result.profile = { ...DEFAULT_PROFILE, ...result.profile };
    if (!Array.isArray(result.dashboards) || result.dashboards.length === 0) {
      const db = makeDashboard('My Dashboard');
      result.dashboards = [db];
      result.activeDashboardId = db.id;
    }
    if (!result.activeDashboardId) {
      result.activeDashboardId = result.dashboards[0].id;
    }
    return result;
  }

  // v1 (has profile / dashboard / onboardingComplete, no schemaVersion)
  const oldProfile = stored.profile || {};
  const oldDashboard = stored.dashboard || {};

  const profile = {
    ...DEFAULT_PROFILE,
    ...oldProfile,
    email: oldProfile.email || '',
    phone: oldProfile.phone || '',
    pronouns: oldProfile.pronouns || '',
    profession: oldProfile.role || '',
  };

  const id = makeId();
  const firstDb = {
    id,
    name: oldProfile.university || 'My Dashboard',
    fontFamily: 'nunito',
    widgets: {
      order: oldDashboard.order || [...DEFAULT_WIDGET_ORDER],
      enabled: { ...DEFAULT_WIDGET_ENABLED, ...(oldDashboard.enabled || {}) },
    },
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    profile,
    onboardingComplete: Boolean(stored.onboardingComplete),
    activeDashboardId: id,
    dashboards: [firstDb],
    theme: { ...DEFAULT_THEME },
    subjectsView: DEFAULT_SUBJECTS_VIEW,
    focusGoalMinutes: DEFAULT_FOCUS_GOAL,
  };
}

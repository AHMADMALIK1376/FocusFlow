import { isFeatureEnabled } from '../../config/featureFlags';

// Shared navigation config used by Sidebar (desktop) and MobileTabBar.
// `feature`, where set, must match an id in config/featureFlags.js; items whose
// feature is off for v1 are filtered out below and never reach either nav.
const ALL_NAV_ITEMS = [
  { id: 'dashboard', path: '/dashboard', labelKey: 'nav.dashboard' },
  { id: 'subjects', path: '/subjects', labelKey: 'nav.subjects' },
  { id: 'grades', path: '/grades', labelKey: 'nav.grades' },
  { id: 'exams', path: '/exams', labelKey: 'nav.exams' },
  { id: 'flashcards', path: '/flashcards', labelKey: 'nav.flashcards' },
  { id: 'deepwork', path: '/focus-mode', labelKey: 'nav.deepWork' },
  { id: 'routine', path: '/routine', labelKey: 'nav.routine' },
  { id: 'attendance', path: '/attendance', labelKey: 'nav.attendance' },
  // New feature routes
  { id: 'notes', path: '/notes', labelKey: 'nav.notes', feature: 'notes' },
  { id: 'goalsx', path: '/goals', labelKey: 'nav.goalsx', feature: 'goals' },
  { id: 'habits', path: '/habits', labelKey: 'nav.habits' },
  { id: 'kanban', path: '/projects', labelKey: 'nav.kanban' },
  { id: 'timetrack', path: '/time', labelKey: 'nav.timetrack', feature: 'timetrack' },
  { id: 'finance', path: '/budget', labelKey: 'nav.budget', feature: 'finance' },
];

export const NAV_ITEMS = ALL_NAV_ITEMS.filter((item) => !item.feature || isFeatureEnabled(item.feature));

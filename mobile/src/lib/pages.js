// The pages listed in the sidebar, and how to get to one of them.
// The same pages, names and order as the website's sidebar (components/layout/navItems.js); a test compares them.
export const PAGES = [
  { id: 'dashboard', href: '/', label: 'Dashboard', icon: 'layout-grid', main: true },
  { id: 'deepwork', href: '/focus', label: 'Deep Work', icon: 'zap', main: true },
  { id: 'routine', href: '/routine', label: 'Daily Routine', icon: 'clock', main: true },
  { id: 'attendance', href: '/attendance', label: 'Attendance', icon: 'chart-column', main: true },
  { id: 'subjects', href: '/subjects', label: 'Subjects', icon: 'graduation-cap' },
  { id: 'grades', href: '/grades', label: 'Grades', icon: 'award' },
  { id: 'exams', href: '/plan?view=deadlines', label: 'Exams & Deadlines', icon: 'calendar-clock' },
  { id: 'flashcards', href: '/flashcards', label: 'Flashcards', icon: 'layers' },
  { id: 'habits', href: '/habits', label: 'Study streaks', icon: 'repeat' },
  { id: 'kanban', href: '/assignments', label: 'Assignments', icon: 'square-kanban' },
];

const TAB_PATHS = ['/', '/subjects', '/plan', '/progress'];
const pathOf = (href) => href.split('?')[0];

export const isHere = (href, pathname) => pathOf(href) === pathname;

// Opens a page from anywhere. Pages opened one after the other do not pile up: Back always goes to a tab.
export function openPage(router, href, pathname) {
  const inTabs = TAB_PATHS.includes(pathname);
  if (href === pathname) return;
  if (TAB_PATHS.includes(pathOf(href))) { if (inTabs) router.navigate(href); else router.dismissTo(href); return; }
  if (!inTabs && router.canDismiss()) router.dismissAll();
  router.push(href);
}

// The pages listed in the sidebar, and how to get to one of them.
export const PAGES = [
  { href: '/', label: 'Today', icon: 'house' },
  { href: '/subjects', label: 'Subjects', icon: 'graduation-cap' },
  { href: '/plan?view=week', label: 'Timetable', icon: 'clock' },
  { href: '/plan?view=deadlines', label: 'Exams and deadlines', icon: 'calendar-clock' },
  { href: '/plan?view=assignments', label: 'Assignments', icon: 'square-kanban' },
  { href: '/progress', label: 'Progress', icon: 'trending-up' },
  { href: '/grades', label: 'Grades and CGPA', icon: 'award' },
  { href: '/attendance', label: 'Attendance', icon: 'list-checks' },
  { href: '/focus', label: 'Focus timer', icon: 'timer' },
  { href: '/habits', label: 'Study streaks', icon: 'flame' },
  { href: '/flashcards', label: 'Flashcards', icon: 'layers' },
  { href: '/routine', label: 'Daily routine', icon: 'repeat' },
  { href: '/alarms', label: 'Alarms', icon: 'bell' },
  { href: '/days-off', label: 'Days off and moved classes', icon: 'calendar' },
  { href: '/scan', label: 'Scan a screenshot', icon: 'scan-line' },
];
export const SETTINGS = { href: '/settings', label: 'Settings', icon: 'settings' };

const TAB_PATHS = ['/', '/subjects', '/plan', '/progress'];
const pathOf = (href) => href.split('?')[0];

// The one item to light up. Timetable and Assignments are views of Plan, so on Plan only Exams and deadlines is lit.
export const isHere = (href, pathname) => !/view=(week|assignments)/.test(href) && pathOf(href) === pathname;

// Opens a page from anywhere. Pages opened one after the other do not pile up: Back always goes to a tab.
export function openPage(router, href, pathname) {
  const inTabs = TAB_PATHS.includes(pathname);
  if (href === pathname) return;
  if (TAB_PATHS.includes(pathOf(href))) { if (inTabs) router.navigate(href); else router.dismissTo(href); return; }
  if (!inTabs && router.canDismiss()) router.dismissAll();
  router.push(href);
}

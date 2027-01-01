// The rules of the notifications page, without any drawing: shared by the website and the Android app.
// An item comes from GET /api/notify/inbox: { id, kind, title, body, url, createdAt, read, answered, answers }.

export const TABS = ["All", "Unread", "Read"];

export const unreadCount = (items) => items.filter((n) => !n.read).length;

export const tabCounts = (items) => {
  const unread = unreadCount(items);
  return { All: items.length, Unread: unread, Read: items.length - unread };
};

export const inTab = (items, tab) => (tab === "All" ? items : items.filter((n) => n.read === (tab === "Read")));

// Whole days between two moments, by the calendar on this device (0 = same day).
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const daysAgo = (at, now) => Math.round((midnight(now) - midnight(new Date(at))) / 86400000);

// Newest first, in folders: Today, Yesterday, Last week, Older. Empty ones are left out.
export function byDay(items, now = new Date()) {
  const groups = ["Today", "Yesterday", "Last week", "Older"].map((name) => ({ name, items: [], unread: 0 }));
  items.forEach((n) => {
    const d = daysAgo(n.createdAt, now);
    const g = groups[d <= 0 ? 0 : d === 1 ? 1 : d <= 7 ? 2 : 3];
    g.items.push(n);
    if (!n.read) g.unread += 1;
  });
  return groups.filter((g) => g.items.length);
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const clock = (d) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "AM" : "PM"}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"} ago`;

export function whenText(at, now = new Date()) {
  const d = new Date(at);
  const days = daysAgo(d, now);
  if (days <= 0) {
    const min = Math.floor((now - d) / 60000);
    if (min < 1) return "Just now";
    return min < 60 ? plural(min, "minute") : plural(Math.floor(min / 60), "hour");
  }
  if (days === 1) return `Sent at ${clock(d)}`;
  if (days <= 7) return `Sent on ${WEEKDAYS[d.getDay()]}, ${clock(d)}`;
  return `Sent on ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export const detail = (n) => (n.answered ? `You answered: ${n.answered}` : n.body);

// What an empty list says: nothing at all yet, nothing left to read, or nothing read.
export function emptyText(tab, total) {
  if (!total) return { title: "No notifications yet", text: "Class reminders, deadlines and questions from FocusFlow will show up here." };
  if (tab === "Unread") return { title: "You are all caught up", text: "New reminders will show up here." };
  return { title: "Nothing read yet", text: "A notification moves here once you open it." };
}

// Before the owner has run the database script, the server says it is not ready.
export const NOT_READY = { title: "Almost ready", text: "The notifications page is still being set up on the server. Your reminders keep coming as usual." };

// The list after a change, shown before the server has answered.
export const withRead = (items, id, read) => items.map((n) => (n.id === id ? { ...n, read } : n));
export const withAllRead = (items) => items.map((n) => (n.read ? n : { ...n, read: true }));
export const withAnswer = (items, id, answer) => items.map((n) => (n.id === id ? { ...n, read: true, answered: answer.title, answers: [] } : n));

export const badgeText = (n) => (n > 99 ? "99+" : String(n));
export const bellLabel = (n) => (n ? `Notifications, ${n} unread` : "Notifications");

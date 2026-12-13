// How a task's due date reads on its card: overdue (red), due within SOON_DAYS (amber), later, or just
// the date once the task is done. Pure: `today` comes in.
export const SOON_DAYS = 3;

const parse = (ymd) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || ""));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};
const short = (d, withDay) => d.toLocaleDateString("en-US", withDay ? { weekday: "short", month: "short", day: "numeric" } : { month: "short", day: "numeric" });

// { tone: "overdue" | "soon" | "later" | "done", text } or null without a (valid) date.
export function dueInfo(dueDate, done, today = new Date()) {
  const d = parse(dueDate);
  if (!d) return null;
  if (done) return { tone: "done", text: short(d, false) };
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((d - t) / 86400000);
  if (days < 0) return { tone: "overdue", text: `Overdue since ${short(d, false)}` };
  if (days === 0) return { tone: "soon", text: "Due today" };
  if (days === 1) return { tone: "soon", text: "Due tomorrow" };
  return { tone: days <= SOON_DAYS ? "soon" : "later", text: `Due ${short(d, true)}` };
}

export const isOverdue = (card, done, today) => (dueInfo(card.dueDate, done, today) || {}).tone === "overdue";

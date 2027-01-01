import { badgeText, bellLabel, byDay, daysAgo, detail, emptyText, inTab, tabCounts, unreadCount, whenText, withAllRead, withAnswer, withRead } from "./inboxLogic";

const NOW = new Date(2027, 0, 8, 14, 0); // Friday 8 January 2027, 2 PM
const at = (d, h, m = 0) => new Date(2027, 0, d, h, m).toISOString();
const n = (id, createdAt, read = false, more = {}) => ({ id, kind: "class", title: id, body: "b", url: "/subjects", createdAt, read, answered: null, answers: [], ...more });
const LIST = [n("a", at(8, 13)), n("b", at(8, 7), true), n("c", at(7, 21)), n("d", at(1, 9), true), n("e", new Date(2026, 11, 20, 9).toISOString())];

test("the three tabs and their counts", () => {
  expect(unreadCount(LIST)).toBe(3);
  expect(tabCounts(LIST)).toEqual({ All: 5, Unread: 3, Read: 2 });
  expect(inTab(LIST, "All")).toHaveLength(5);
  expect(inTab(LIST, "Unread").map((x) => x.id)).toEqual(["a", "c", "e"]);
  expect(inTab(LIST, "Read").map((x) => x.id)).toEqual(["b", "d"]);
});

test("folders by the calendar day, empty ones left out", () => {
  expect(byDay(LIST, NOW).map((g) => [g.name, g.items.map((x) => x.id).join(""), g.unread])).toEqual([
    ["Today", "ab", 1], ["Yesterday", "c", 1], ["Last week", "d", 0], ["Older", "e", 1],
  ]);
  expect(byDay([], NOW)).toEqual([]);
  expect(daysAgo(at(7, 23, 59), new Date(2027, 0, 8, 0, 1))).toBe(1);
  expect(byDay([n("ahead", at(9, 1))], NOW)[0].name).toBe("Today"); // a phone whose clock is behind
});

test("when it was sent, in words", () => {
  expect(whenText(at(8, 14), NOW)).toBe("Just now");
  expect(whenText(at(8, 15), NOW)).toBe("Just now");
  expect(whenText(at(8, 13, 59), NOW)).toBe("1 minute ago");
  expect(whenText(at(8, 13), NOW)).toBe("1 hour ago");
  expect(whenText(at(8, 11), NOW)).toBe("3 hours ago");
  expect(whenText(at(7, 21), NOW)).toBe("Sent at 9:00 PM");
  expect(whenText(at(7, 0, 5), NOW)).toBe("Sent at 12:05 AM");
  expect(whenText(at(1, 12, 50), NOW)).toBe("Sent on Friday, 12:50 PM");
  expect(whenText(new Date(2026, 11, 20, 9).toISOString(), NOW)).toBe("Sent on 20 December");
});

test("changes shown before the server answers", () => {
  expect(withRead(LIST, "a", true)[0].read).toBe(true);
  expect(withRead(LIST, "b", false)[1].read).toBe(false);
  expect(unreadCount(withAllRead(LIST))).toBe(0);
  const q = [n("q", at(8, 13), false, { answers: [{ action: "yes", title: "Submitted" }] })];
  const [done] = withAnswer(q, "q", { action: "yes", title: "Submitted" });
  expect(done).toMatchObject({ read: true, answers: [] });
  expect(detail(done)).toBe("You answered: Submitted");
  expect(detail(q[0])).toBe("b");
});

test("empty texts, the badge and the bell's name", () => {
  expect(emptyText("Unread", 0).title).toBe("No notifications yet");
  expect(emptyText("Unread", 3).title).toBe("You are all caught up");
  expect(emptyText("Read", 3).title).toBe("Nothing read yet");
  expect([badgeText(4), badgeText(99), badgeText(100)]).toEqual(["4", "99", "99+"]);
  expect([bellLabel(0), bellLabel(4)]).toEqual(["Notifications", "Notifications, 4 unread"]);
});

// The page with its real provider and bell; only the server calls are stand-ins.
import React from "react";
import { act, render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import NotificationsPage from "./NotificationsPage";
import BellButton from "../features/notifications/BellButton";
import { InboxProvider } from "../features/notifications/InboxProvider";
import { notifyAPI } from "../services/api";

const mockNavigate = jest.fn();
const mockToast = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: "/notifications" }),
  Link: ({ to, children, ...rest }) => <a href={to} {...rest}>{children}</a>,
}), { virtual: true });
jest.mock("../services/api", () => ({ notifyAPI: { getInbox: jest.fn(), setRead: jest.fn(), readAll: jest.fn(), answerInbox: jest.fn() } }));
const mockSubjects = jest.fn();
const mockTasks = jest.fn();
jest.mock("../components/context/AppContext", () => ({ useApp: () => ({ refreshSubjectData: mockSubjects, refreshTasks: mockTasks }) }));
jest.mock("../components/ui/Toast", () => ({ useToast: () => ({ toast: mockToast }), ToastProvider: ({ children }) => children }));
jest.mock("../components/common/PageMascot", () => () => null);

const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const item = (id, kind, title, more = {}) => ({ id, kind, title, body: "", url: "/subjects", createdAt: ago(0), read: false, answered: null, answers: [], ...more });
const ITEMS = () => [
  item("class:1", "class", "Databases in 20 minutes", { body: "11:00 AM, Room 204" }),
  item("att:1", "attendance", "Did you attend Maths?", { url: "/attendance", answers: [{ action: "present", title: "Attended" }, { action: "absent", title: "Missed" }] }),
  item("digest:1", "digest", "Today, Friday", { read: true, createdAt: ago(60 * 24 * 3) }),
];

beforeEach(() => {
  notifyAPI.getInbox.mockResolvedValue({ ready: true, items: ITEMS() });
  notifyAPI.setRead.mockResolvedValue({ success: true });
  notifyAPI.readAll.mockResolvedValue({ success: true });
  notifyAPI.answerInbox.mockResolvedValue({ success: true });
});

const open = async () => {
  render(<InboxProvider><BellButton /><NotificationsPage /></InboxProvider>);
  await waitFor(() => expect(screen.queryByText("Loading notifications…")).toBeNull());
};
const titles = () => screen.queryAllByTestId("notification").map((el) => el.querySelector("button").textContent);
const bell = () => screen.getByRole("button", { name: /^Notifications/ });
const tab = (name) => screen.getByRole("button", { name: new RegExp(`^${name} ?\\d`) });

test("folders by day, counts on the switch and on the bell", async () => {
  await open();
  expect(within(screen.getByTestId("day-Today")).getByText("2 unread")).toBeInTheDocument();
  expect(screen.getByTestId("day-Last week")).toBeInTheDocument();
  expect([tab("All").textContent, tab("Unread").textContent, tab("Read").textContent]).toEqual(["All3", "Unread2", "Read1"]);
  expect(bell()).toHaveAccessibleName("Notifications, 2 unread");
  expect(screen.getByText("Choose your reminders").closest("a")).toHaveAttribute("href", "/settings?open=reminders");
});

test("the switch shows unread only, and read only", async () => {
  await open();
  fireEvent.click(tab("Unread"));
  expect(titles()).toHaveLength(2);
  fireEvent.click(tab("Read"));
  expect(titles()).toHaveLength(1);
  expect(titles()[0]).toContain("Today, Friday");
});

test("opening one marks it read and goes to its page", async () => {
  await open();
  await act(async () => { fireEvent.click(screen.getByText("Databases in 20 minutes")); });
  expect(notifyAPI.setRead).toHaveBeenCalledWith("class:1", true);
  expect(mockNavigate).toHaveBeenCalledWith("/subjects");
  expect(bell()).toHaveAccessibleName("Notifications, 1 unread");
});

test("the dot switches read and unread without leaving the page", async () => {
  await open();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Mark as unread: Today, Friday" })); });
  expect(notifyAPI.setRead).toHaveBeenCalledWith("digest:1", false);
  expect(bell()).toHaveAccessibleName("Notifications, 3 unread");
  expect(mockNavigate).not.toHaveBeenCalled();
});

test("answering in the list saves it, then shows the answer as read", async () => {
  await open();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Missed" })); });
  expect(notifyAPI.answerInbox).toHaveBeenCalledWith("att:1", "absent");
  expect(screen.getByText("You answered: Missed")).toBeInTheDocument();
  expect(mockSubjects).toHaveBeenCalledTimes(1);
  expect(mockTasks).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Attended" })).toBeNull();
  expect(bell()).toHaveAccessibleName("Notifications, 1 unread");
});

test("an answer that did not save keeps its buttons and says why", async () => {
  notifyAPI.answerInbox.mockRejectedValue(new Error("That subject no longer exists."));
  await open();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Attended" })); });
  expect(mockToast).toHaveBeenCalledWith("That subject no longer exists.", { tone: "focus" });
  expect(screen.getByRole("button", { name: "Attended" })).toBeEnabled();
});

test("mark all read empties Unread and hides the button and the badge", async () => {
  await open();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Mark all read" })); });
  expect(notifyAPI.readAll).toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Mark all read" })).toBeNull();
  expect(bell()).toHaveAccessibleName("Notifications");
  fireEvent.click(tab("Unread"));
  expect(screen.getByText("You are all caught up")).toBeInTheDocument();
});

test("a change that failed comes back to what the server has", async () => {
  notifyAPI.readAll.mockRejectedValue(new Error("No internet"));
  await open();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Mark all read" })); });
  expect(bell()).toHaveAccessibleName("Notifications, 2 unread");
  expect(mockToast).toHaveBeenCalledWith("No internet", { tone: "focus" });
});

test("a list asked for while a change is being saved does not undo it", async () => {
  await open();
  let saved;
  let list;
  notifyAPI.readAll.mockReturnValue(new Promise((r) => { saved = r; }));
  fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
  notifyAPI.getInbox.mockReturnValue(new Promise((r) => { list = r; }));
  fireEvent(document, new Event("visibilitychange"));
  expect(notifyAPI.getInbox).toHaveBeenLastCalledWith({ background: true });
  await act(async () => { saved({}); });
  await act(async () => { list({ ready: true, items: ITEMS() }); });
  expect(bell()).toHaveAccessibleName("Notifications");
});

test("nothing yet, not set up yet, and could not load", async () => {
  notifyAPI.getInbox.mockResolvedValue({ ready: true, items: [] });
  const first = render(<InboxProvider><NotificationsPage /></InboxProvider>);
  expect(await screen.findByText("No notifications yet")).toBeInTheDocument();
  first.unmount();
  notifyAPI.getInbox.mockResolvedValue({ ready: false, items: [] });
  const second = render(<InboxProvider><NotificationsPage /></InboxProvider>);
  expect(await screen.findByText("Almost ready")).toBeInTheDocument();
  second.unmount();
  notifyAPI.getInbox.mockRejectedValue(new Error("Server asleep"));
  render(<InboxProvider><NotificationsPage /></InboxProvider>);
  expect(await screen.findByText("Server asleep")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
});

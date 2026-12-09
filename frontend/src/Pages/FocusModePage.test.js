import React, { useState } from "react";
import { render, screen, fireEvent, within, act, waitFor } from "@testing-library/react";
import FocusModePage from "./FocusModePage";

const mockApi = { getSessions: jest.fn(), createSession: jest.fn(), deleteSession: jest.fn(), deleteAll: jest.fn() };
const mockSubjects = jest.fn();
jest.mock("../services/api", () => ({
  focusAPI: { getSessions: (...a) => mockApi.getSessions(...a), createSession: (...a) => mockApi.createSession(...a), deleteSession: (...a) => mockApi.deleteSession(...a), deleteAll: (...a) => mockApi.deleteAll(...a) },
  subjectAPI: { getAll: (...a) => mockSubjects(...a) },
  getToken: () => "signed-in",
}));
const mockSetGoal = jest.fn();
jest.mock("../preferences/usePreferences", () => ({ usePreferences: () => ({ focusGoalMinutes: 120, setFocusGoal: mockSetGoal }) }));
// The timer's clock lives in AppContext; here a plain state stand-in.
jest.mock("../components/context/AppContext", () => {
  const React = require("react");
  const Ctx = React.createContext(null);
  return { __Ctx: Ctx, useApp: () => React.useContext(Ctx) };
});
const { __Ctx } = jest.requireMock("../components/context/AppContext");
function Clock({ children }) {
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(25);
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  return <__Ctx.Provider value={{ hours, setHours, minutes, setMinutes, seconds, setSeconds, isActive, setIsActive }}>{children}</__Ctx.Provider>;
}
const renderPage = () => render(<Clock><FocusModePage /></Clock>);

const iso = (daysAgo, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, m, 0, 0); return d.toISOString(); };
const SESSIONS = [
  { id: "1", activityName: "DB Systems revision", durationSetSeconds: 1500, actualDoneSeconds: 1500, startTime: iso(0, 0, 1), endTime: iso(0, 0, 26), status: "Completed" },
  { id: "2", activityName: "OS lab report", durationSetSeconds: 3000, actualDoneSeconds: 2460, startTime: iso(1, 14), endTime: iso(1, 14, 41), status: "Stopped Early" },
];

beforeEach(() => {
  Object.values(mockApi).forEach((f) => f.mockReset());
  mockSubjects.mockReset(); mockSetGoal.mockReset();
  mockApi.getSessions.mockResolvedValue(SESSIONS);
  mockSubjects.mockResolvedValue([{ name: "Database Systems" }, { name: "Operating Systems" }]);
});

test("shows the timer folder, the four numbers, the week and the roadmap from the saved sessions", async () => {
  renderPage();
  expect(await screen.findByTestId("timer-folder")).toBeInTheDocument();
  expect(screen.getByTestId("timer-state")).toHaveTextContent("Ready");
  expect(within(screen.getByTestId("stat-today")).getByText("25 m")).toBeInTheDocument();
  expect(within(screen.getByTestId("stat-today")).getByText("1 session")).toBeInTheDocument();
  expect(within(screen.getByTestId("stat-week")).getByText("1 h 6 m")).toBeInTheDocument();
  expect(within(screen.getByTestId("stat-streak")).getByText("2 days")).toBeInTheDocument();
  expect(within(screen.getByTestId("stat-finished")).getByText("50%")).toBeInTheDocument();
  expect(screen.getAllByTestId("week-bar")).toHaveLength(7);
  const road = screen.getByTestId("roadmap");
  expect(within(road).getByText("Today")).toBeInTheDocument();
  expect(within(road).getByText("Yesterday")).toBeInTheDocument();
  expect(within(road).getByText("Stopped early")).toBeInTheDocument();
  expect(within(road).getByText("50 m goal · 41 m")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Daily goal · 25 m of 2 h/ })).toBeInTheDocument();
});

test("a subject chip fills in the task, and a preset sets the time", async () => {
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "Database Systems" }));
  expect(screen.getByLabelText("What are you focusing on?")).toHaveValue("Database Systems");
  fireEvent.click(screen.getByRole("button", { name: "50 min" }));
  expect(screen.getByRole("button", { name: "50 min" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "25 min" })).toHaveAttribute("aria-pressed", "false");
});

test("starting without a task name asks for one, on the page instead of a pop-up", async () => {
  window.alert = jest.fn();
  renderPage();
  await screen.findByTestId("timer-folder");
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Name what you are focusing on first.");
  expect(window.alert).not.toHaveBeenCalled();
});

test("starting runs the clock; reset then stops early and saves the session", async () => {
  mockApi.createSession.mockResolvedValue({ sessionId: "new" });
  renderPage();
  await screen.findByTestId("timer-folder");
  fireEvent.change(screen.getByLabelText("What are you focusing on?"), { target: { value: "Essay" } });
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  expect(screen.getByTestId("timer-state")).toHaveTextContent("Running");
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(screen.getByTestId("timer-state")).toHaveTextContent("Paused");
  fireEvent.keyDown(screen.getByRole("button", { name: "Resume" }), { key: "Enter" });
  expect(screen.getByTestId("timer-state")).toHaveTextContent("Running");
  expect(screen.getByRole("button", { name: "25 min" })).toBeDisabled();
  await act(async () => { fireEvent.click(screen.getByLabelText("Stop and save")); });
  expect(mockApi.createSession).toHaveBeenCalledWith(expect.objectContaining({ activityName: "Essay", status: "Stopped Early", durationSetSeconds: 1500 }));
  expect(screen.getByTestId("timer-state")).toHaveTextContent("Ready");
  expect(within(screen.getByTestId("roadmap")).getAllByTestId("roadmap-item")).toHaveLength(3);
});

test("run again loads that session into the timer; delete removes it", async () => {
  mockApi.deleteSession.mockResolvedValue({});
  renderPage();
  await screen.findByTestId("roadmap");
  Element.prototype.scrollIntoView = jest.fn();
  fireEvent.click(screen.getByRole("button", { name: "Run OS lab report again" }));
  expect(screen.getByLabelText("What are you focusing on?")).toHaveValue("OS lab report");
  expect(screen.getByRole("button", { name: "50 min" })).toHaveAttribute("aria-pressed", "true");
  await act(async () => { fireEvent.click(within(screen.getByTestId("roadmap")).getByTitle("Delete session")); });
  expect(mockApi.deleteSession).toHaveBeenCalledWith("1");
});

test("the goal pill picks a new daily goal", async () => {
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: /Daily goal/ }));
  fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitemradio", { name: "3 h a day" }));
  expect(mockSetGoal).toHaveBeenCalledWith(180);
});

test("with no sessions and no subjects, every part still says something useful", async () => {
  mockApi.getSessions.mockResolvedValue([]);
  mockSubjects.mockRejectedValue(new Error("offline"));
  renderPage();
  expect(await screen.findByText("No focus sessions yet. Start one to build your roadmap.")).toBeInTheDocument();
  expect(screen.getByText("Start one today")).toBeInTheDocument();
  expect(screen.getByText("No sessions yet")).toBeInTheDocument();
  expect(screen.queryByLabelText("Your subjects")).toBeNull();
  expect(screen.queryByRole("button", { name: "Clear history" })).toBeNull();
});

test("clear history asks first", async () => {
  mockApi.deleteAll.mockResolvedValue({});
  renderPage();
  await screen.findByTestId("roadmap");
  window.confirm = jest.fn(() => false);
  fireEvent.click(screen.getByRole("button", { name: "Clear history" }));
  expect(mockApi.deleteAll).not.toHaveBeenCalled();
  window.confirm = jest.fn(() => true);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Clear history" })); });
  await waitFor(() => expect(screen.getByText("No focus sessions yet. Start one to build your roadmap.")).toBeInTheDocument());
});

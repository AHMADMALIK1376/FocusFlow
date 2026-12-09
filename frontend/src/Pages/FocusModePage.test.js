import React, { useState } from "react";
import { render, screen, fireEvent, within, act, waitFor } from "@testing-library/react";
import FocusModePage from "./FocusModePage";
import { useFocusRun } from "../features/focus/useFocusRun";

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
// The real run logic (useFocusRun), around a clock the tests move by hand (setClock).
let setClock;
function Clock({ children }) {
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(25);
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  setClock = (h, m, s) => { setHours(h); setMinutes(m); setSeconds(s); };
  const run = useFocusRun({ hours, minutes, seconds, isActive, setIsActive, setHours, setMinutes, setSeconds });
  return <__Ctx.Provider value={{ hours, setHours, minutes, setMinutes, seconds, setSeconds, isActive, setIsActive, ...run }}>{children}</__Ctx.Provider>;
}
const renderPage = (page = <FocusModePage />) => render(<Clock>{page}</Clock>);

const iso = (daysAgo, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, m, 0, 0); return d.toISOString(); };
const SESSIONS = [
  { id: "1", activityName: "DB Systems revision", durationSetSeconds: 1500, actualDoneSeconds: 1500, startTime: iso(0, 12, 0), endTime: iso(0, 12, 25), status: "Completed" },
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

test("run again loads that session into the timer and keeps it (and the numbers); delete removes it", async () => {
  mockApi.deleteSession.mockResolvedValue({});
  renderPage();
  await screen.findByTestId("roadmap");
  Element.prototype.scrollIntoView = jest.fn();
  fireEvent.click(screen.getByRole("button", { name: "Run OS lab report again" }));
  expect(screen.getByLabelText("What are you focusing on?")).toHaveValue("OS lab report");
  expect(screen.getByRole("button", { name: "50 min" })).toHaveAttribute("aria-pressed", "true");
  expect(within(screen.getByTestId("roadmap")).getAllByTestId("roadmap-item")).toHaveLength(2);
  expect(within(screen.getByTestId("stat-week")).getByText("1 h 6 m")).toBeInTheDocument();
  await act(async () => { fireEvent.click(within(screen.getByTestId("roadmap")).getAllByTitle("Delete session")[0]); });
  expect(mockApi.deleteSession).toHaveBeenCalledWith("1");
});

test("the goal pill picks a new daily goal, and closes on Escape", async () => {
  renderPage();
  const pill = await screen.findByRole("button", { name: /Daily goal/ });
  fireEvent.click(pill);
  expect(pill).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(within(screen.getByRole("group", { name: "Daily focus goal" })).getByRole("button", { name: "3 h a day" }));
  expect(mockSetGoal).toHaveBeenCalledWith(180);
  expect(screen.queryByRole("group", { name: "Daily focus goal" })).toBeNull();
  fireEvent.click(pill);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("group", { name: "Daily focus goal" })).toBeNull();
});

test("a run that reaches zero is saved as completed, with the preset's length", async () => {
  mockApi.createSession.mockResolvedValue({ sessionId: "fin" });
  renderPage();
  await screen.findByTestId("timer-folder");
  fireEvent.change(screen.getByLabelText("What are you focusing on?"), { target: { value: "Essay" } });
  fireEvent.click(screen.getByRole("button", { name: "50 min" }));
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  await act(async () => { setClock(0, 0, 0); });
  expect(mockApi.createSession).toHaveBeenCalledWith(expect.objectContaining({ activityName: "Essay", status: "Completed", durationSetSeconds: 3000, actualDoneSeconds: 3000 }));
  await waitFor(() => expect(within(screen.getByTestId("roadmap")).getAllByTestId("roadmap-item")).toHaveLength(3));
  expect(screen.getByTestId("timer-state")).toHaveTextContent("Ready");
});

test("stopping early saves what was done; a failed save says so", async () => {
  mockApi.createSession.mockRejectedValue(new Error("offline"));
  renderPage();
  await screen.findByTestId("timer-folder");
  fireEvent.change(screen.getByLabelText("What are you focusing on?"), { target: { value: "Essay" } });
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  act(() => { setClock(0, 10, 0); });
  await act(async () => { fireEvent.click(screen.getByLabelText("Stop and save")); });
  expect(mockApi.createSession).toHaveBeenCalledWith(expect.objectContaining({ status: "Stopped Early", durationSetSeconds: 1500, actualDoneSeconds: 900, remainingSeconds: 600 }));
  expect(screen.getByRole("alert")).toHaveTextContent("could not be saved");
});

test("leaving the page mid-run and coming back keeps the task and the run", async () => {
  function Switch() {
    const [on, setOn] = useState(true);
    return <><button onClick={() => setOn((v) => !v)}>toggle page</button>{on && <FocusModePage />}</>;
  }
  renderPage(<Switch />);
  await screen.findByTestId("timer-folder");
  fireEvent.change(screen.getByLabelText("What are you focusing on?"), { target: { value: "Essay" } });
  fireEvent.click(screen.getByRole("button", { name: "90 min" }));
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  fireEvent.click(screen.getByText("toggle page"));
  fireEvent.click(screen.getByText("toggle page"));
  await screen.findByTestId("timer-folder");
  expect(screen.getByTestId("timer-state")).toHaveTextContent("Paused");
  expect(screen.getByLabelText("What are you focusing on?")).toHaveValue("Essay");
  mockApi.createSession.mockResolvedValue({ sessionId: "x" });
  act(() => { setClock(1, 0, 0); });
  await act(async () => { fireEvent.click(screen.getByLabelText("Stop and save")); });
  expect(mockApi.createSession).toHaveBeenCalledWith(expect.objectContaining({ durationSetSeconds: 5400, actualDoneSeconds: 1800, startTime: expect.any(String) }));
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

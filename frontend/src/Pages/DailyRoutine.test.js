import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import DailyRoutine from "./DailyRoutine";
import { routineAPI as mockApi } from "../services/api";

const mockToast = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../services/api", () => {
  const api = { getAll: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn(), deleteAll: jest.fn(), complete: jest.fn() };
  return { routineAPI: api, getToken: () => "cookie" };
});
jest.mock("../components/context/AppContext", () => ({ useApp: () => ({ setTimetable: () => {} }) }));
jest.mock("../components/ui/Toast", () => ({ useToast: () => ({ toast: mockToast }) }));
jest.mock("../features/subjects/useSubjects", () => ({ useSubjects: () => ({ subjects: [], refresh: () => {} }) }));
jest.mock("../features/subjects/TimetableImportModal", () => () => null);
jest.mock("../components/common/useMaxWidth", () => ({ useMaxWidth: () => false }));

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TODAY = WEEK[(new Date().getDay() + 6) % 7];
const routines = () => [
  { id: "r1", activity: "Gym", time: "00:00", repeatOn: WEEK, color: "#22c55e", dayColors: {}, completedDays: [] },
  { id: "r2", activity: "Read", time: "23:59", repeatOn: WEEK, color: "#3b82f6", dayColors: {}, completedDays: [] },
];

beforeEach(() => {
  Object.values(mockApi).forEach((f) => f.mockReset());
  mockToast.mockReset();
  mockApi.getAll.mockResolvedValue(routines());
});

it("shows today's folder, timeline and consistency", async () => {
  render(<DailyRoutine />);
  expect(await screen.findByTestId("day-folder")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /Daily Routine/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: new RegExp(`today, 2 activities`) })).toHaveAttribute("aria-pressed", "true");
  const timeline = screen.getByTestId("routine-timeline");
  expect(within(timeline).getByText("Gym")).toBeInTheDocument();
  expect(within(timeline).getByText(/Next: Read in/)).toBeInTheDocument();
  expect(within(timeline).getByLabelText("Now")).toBeInTheDocument();
  expect(within(screen.getByTestId("routine-consistency")).getByText("Read")).toBeInTheDocument();
});

it("adds an activity through the Add pop-up", async () => {
  mockApi.create.mockResolvedValue({ routine: { id: "r3", activity: "Walk", time: "12:00", repeatOn: [TODAY], color: "#6366f1", dayColors: {}, completedDays: [] } });
  render(<DailyRoutine />);
  await screen.findByTestId("day-folder");
  fireEvent.click(screen.getAllByRole("button", { name: /Add activity/ })[0]);
  const dialog = screen.getByTestId("add-routine-popup");
  fireEvent.change(within(dialog).getByLabelText("What"), { target: { value: "Walk" } });
  fireEvent.change(within(dialog).getByLabelText("At"), { target: { value: "12:00" } });
  fireEvent.click(within(dialog).getByRole("button", { name: TODAY }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Add to routine" }));
  await waitFor(() => expect(mockApi.create).toHaveBeenCalledWith(expect.objectContaining({ activity: "Walk", time: "12:00", repeatOn: [TODAY] })));
  expect(await within(screen.getByTestId("routine-timeline")).findByText("Walk")).toBeInTheDocument();
  expect(screen.queryByTestId("add-routine-popup")).not.toBeInTheDocument();
  expect(mockToast).toHaveBeenCalledWith("Walk added to your routine", expect.anything());
});

it("goes from Edit to Remove and removes the activity from that day", async () => {
  mockApi.update.mockResolvedValue({});
  render(<DailyRoutine />);
  await screen.findByTestId("day-folder");
  fireEvent.click(screen.getByRole("button", { name: "Edit Read" }));
  fireEvent.click(within(screen.getByTestId("edit-routine-popup")).getByRole("button", { name: "Delete activity" }));
  const del = screen.getByTestId("delete-routine-popup");
  expect(within(del).getByTestId("remove-summary")).toHaveTextContent(/Read will be removed from/);
  fireEvent.click(within(del).getByRole("button", { name: /^Remove from/ }));
  await waitFor(() => expect(mockApi.update).toHaveBeenCalledWith("r2", expect.objectContaining({ repeatOn: WEEK.filter((d) => d !== TODAY) })));
});

it("shows the whole week as day folders and opens a day", async () => {
  render(<DailyRoutine />);
  await screen.findByTestId("day-folder");
  fireEvent.click(screen.getByRole("button", { name: /Whole week/ }));
  expect(screen.queryByTestId("day-folder")).not.toBeInTheDocument();
  WEEK.forEach((d) => expect(screen.getByTestId(`week-${d}`)).toBeInTheDocument());
  expect(screen.getByTestId(`week-${TODAY}`)).toHaveAttribute("data-tone", "coral");
  expect(within(screen.getByTestId("week-Mon")).getByText("Gym")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Open Monday, 2 activities" }));
  expect(screen.getByTestId("day-folder")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Monday's timeline" })).toBeInTheDocument();
});

it("shows the error with a retry", async () => {
  const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
  mockApi.getAll.mockRejectedValue(new Error("Network down"));
  render(<DailyRoutine />);
  expect(await screen.findByText("Network down")).toBeInTheDocument();
  quiet.mockRestore();
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
});

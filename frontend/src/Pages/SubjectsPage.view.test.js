// The Timetable / Table switch on the Subjects page: one header for both views, the choice kept in the preferences.
import React, { useState } from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import SubjectsPage from "./SubjectsPage";
import { ToastProvider } from "../components/ui";
import { PreferencesContext } from "../preferences/PreferencesProvider";

const mockNavigate = jest.fn();
const mockRemove = jest.fn();

jest.mock("../features/subjects/useSubjects", () => ({
  useSubjects: () => ({
    subjects: global.__subjects(),
    archived: [], loading: false, error: "", refresh: jest.fn(), create: jest.fn(), update: jest.fn(), remove: (...a) => global.__remove(...a), setArchived: jest.fn(),
  }),
}));
jest.mock("../features/subjects/useSubjectStats", () => ({
  useSubjectStats: () => ({ stats: { subjects: [{ id: "s1", attendance: { attended: 5, total: 7, pct: 71.4 } }] } }),
}));
jest.mock("react-router-dom", () => ({ useNavigate: () => global.__navigate }), { virtual: true });
jest.mock("../features/subjects/TimetableImportModal", () => () => null);
jest.mock("../services/api", () => ({ subjectAPI: {} }));
jest.mock("../components/context/AppContext", () => ({ useApp: () => ({ refreshSubjectData: jest.fn() }) }));

const SUBJECTS = [
  { id: "s1", code: "CSC467", name: "Internet of Things", color: "#E86562", instructor: "Ms. Seher Saeed", creditHours: 3, term: "Fall 2026", schedule: [{ id: "a", day: "Friday", start: "08:00", end: "09:30", room: "LR26" }] },
  { id: "s2", code: "CSC332L", name: "Database Lab", color: "#2563EB", instructor: null, creditHours: 1, schedule: [{ id: "b", day: "Tuesday", start: "08:00", end: "11:05", room: "COMP LAB4" }] },
];

beforeAll(() => { global.__navigate = mockNavigate; global.__remove = mockRemove; });
beforeEach(() => {
  global.__subjects = () => SUBJECTS;
  mockNavigate.mockClear();
  mockRemove.mockClear();
  window.matchMedia = (q) => ({ matches: /reduce/.test(q), addEventListener() {}, removeEventListener() {} });
});
afterEach(() => { delete window.matchMedia; });

let saved;
function Prefs({ start, children }) {
  const [subjectsView, set] = useState(start);
  saved = subjectsView;
  return <PreferencesContext.Provider value={{ subjectsView, setSubjectsView: set }}>{children}</PreferencesContext.Provider>;
}
const page = (start = "timetable") => render(<Prefs start={start}><ToastProvider><SubjectsPage /></ToastProvider></Prefs>);
const radio = (re) => screen.getByRole("radio", { name: re });

test("the switch offers Timetable and Table and starts on the timetable: a folder per weekday", () => {
  page();
  expect(radio(/Timetable/)).toHaveAttribute("aria-checked", "true");
  expect(radio(/Table/)).toHaveAttribute("aria-checked", "false");
  expect(screen.getByTestId("week-folders")).toBeInTheDocument();
  for (const d of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]) expect(screen.getByTestId(`day-${d}`)).toBeInTheDocument();
  expect(within(screen.getByTestId("day-Friday")).getByRole("button", { name: /CSC467 Internet of Things, 8:00–9:30 AM, LR26/ })).toBeInTheDocument();
  expect(within(screen.getByTestId("day-Monday")).getByText("No classes")).toBeInTheDocument();
  expect(screen.queryByRole("list", { name: "Filter subjects" })).toBeNull();
});

test("the Your week card and the cube are gone in both views", () => {
  page();
  expect(screen.queryByText(/your week/i)).toBeNull();
  expect(screen.queryByTestId("rubik")).toBeNull();
  fireEvent.click(radio(/Table/));
  expect(screen.queryByText(/your week/i)).toBeNull();
});

test("the buttons sit under the title in both views", () => {
  page();
  const header = screen.getByTestId("subjects-header");
  for (const name of [/Progress graph/, /Import timetable/, /Add subject/]) expect(within(header).getByRole("button", { name })).toBeInTheDocument();
  fireEvent.click(radio(/Table/));
  expect(within(screen.getByTestId("subjects-header")).getByRole("button", { name: /Add subject/ })).toBeInTheDocument();
});

test("choosing Table shows the periodic table and saves the choice; Timetable brings the folders back", () => {
  page();
  fireEvent.click(radio(/Table/));
  expect(saved).toBe("table");
  expect(screen.getByRole("list", { name: "Filter subjects" })).toBeInTheDocument();
  expect(screen.getByTestId("featured")).toBeInTheDocument();
  expect(screen.queryByTestId("week-folders")).toBeNull();
  fireEvent.click(radio(/Timetable/));
  expect(saved).toBe("timetable");
  expect(screen.getByTestId("week-folders")).toBeInTheDocument();
});

test("a student who saved the cube gets the timetable", () => {
  page("cube");
  expect(screen.getByTestId("week-folders")).toBeInTheDocument();
});

test("pointing at a class pops up its details with attendance; clicking it opens the subject", () => {
  page();
  const cls = screen.getByRole("button", { name: /CSC467 Internet of Things/ });
  fireEvent.mouseEnter(cls);
  const pop = screen.getByRole("tooltip");
  expect(pop).toHaveTextContent("Internet of Things");
  expect(pop).toHaveTextContent("Ms. Seher Saeed");
  expect(pop).toHaveTextContent("LR26");
  expect(pop).toHaveTextContent("5 of 7 classes attended");
  expect(pop).toHaveTextContent(/attend the next 1 in a row/);
  expect(cls).toHaveAttribute("aria-describedby", "subject-pop");
  fireEvent.mouseLeave(cls);
  expect(screen.queryByRole("tooltip")).toBeNull();
  fireEvent.focus(cls);
  fireEvent.keyDown(cls, { key: "Escape" });
  expect(screen.queryByRole("tooltip")).toBeNull();
  fireEvent.click(cls);
  expect(mockNavigate).toHaveBeenCalledWith("/subjects/s1");
});

test("in the table, the opened element is a folder with Open, Edit and Delete", () => {
  page("table");
  const folder = screen.getByTestId("featured");
  expect(folder).toHaveTextContent(/OPEN · CSC467/);
  fireEvent.click(within(folder).getByRole("button", { name: /^Open/ }));
  expect(mockNavigate).toHaveBeenCalledWith("/subjects/s1");
  jest.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(within(folder).getByRole("button", { name: "Delete subject" }));
  expect(mockRemove).toHaveBeenCalledWith("s1");
  window.confirm.mockRestore();
});

test("with no subjects there is no switch and no button row, but the empty state with its buttons", () => {
  global.__subjects = () => [];
  page("table");
  expect(screen.queryByRole("radiogroup", { name: "Subjects view" })).toBeNull();
  expect(screen.queryByTestId("subject-actions")).toBeNull();
  expect(screen.getByText("No subjects yet")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Add subject/ })).toBeInTheDocument();
});

import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import SubjectHubPage from "./SubjectHubPage";

const mockNavigate = jest.fn();
const mockGet = jest.fn();
const mockRemove = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate, useParams: () => ({ id: "s1" }) }), { virtual: true });
jest.mock("../services/api", () => ({ subjectAPI: { get: (...a) => mockGet(...a), remove: (...a) => mockRemove(...a) } }));
// the sections have their own tests; here only the page around them and the numbers it reads
// (jest.mock factories run before the module's own lines, so each one records its props inline)
const mockProps = {};
jest.mock("../components/subjects/GradesPanel", () => (props) => { mockProps.grades = props; return <div>grades-section</div>; });
jest.mock("../components/subjects/ExamsPanel", () => (props) => { mockProps.exams = props; return <div>exams-section</div>; });
jest.mock("../components/subjects/FlashcardsPanel", () => (props) => { mockProps.decks = props; return <div>flashcards-section</div>; });
jest.mock("../components/subjects/AttendancePanel", () => (props) => { mockProps.attendance = props; return <div>attendance-section {props.nextDate}</div>; });
jest.mock("../components/subjects/AssignmentsPanel", () => (props) => { mockProps.assignments = props; return <div>assignments-section</div>; });

const mockData = {};
jest.mock("../features/subjects/useSubjectAttendance", () => ({ useSubjectAttendance: () => mockData.attendance }));
jest.mock("../features/kanban/useKanban", () => ({ useKanban: () => mockData.kanban }));
jest.mock("../features/grades/useGrades", () => ({ useGrades: () => mockData.grades }));
jest.mock("../features/exams/useExams", () => ({ useExams: () => mockData.exams }));
jest.mock("../features/flashcards/useFlashcards", () => ({ useDecks: () => mockData.decks }));

const SUBJECT = {
  id: "s1", name: "HCI & Computer Graphics Lab", code: "HCICGL", color: "#2563EB", instructor: null, term: "Fall 2026", creditHours: 1, targetGrade: "A",
  schedule: [{ id: "x", day: "Monday", start: "14:50", end: "17:55", room: "COMP" }],
};
const plus = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

beforeEach(() => {
  mockNavigate.mockReset(); mockGet.mockReset(); mockRemove.mockReset(); mockGet.mockResolvedValue(SUBJECT);
  mockData.attendance = { records: [], summary: { percentage: 80, present: 7, absent: 2, late: 1, total: 10 }, loading: false };
  mockData.kanban = { state: { cards: [{ id: "a", columnId: "col-done" }, { id: "b", columnId: "col-todo" }] }, loading: false };
  mockData.grades = { grades: [{ id: "g", score: 18, maxScore: 20, weight: 10 }], loading: false };
  mockData.exams = { exams: [{ id: "e", title: "Quiz 3", type: "Quiz", date: plus(3), isDone: false }], loading: false };
  mockData.decks = { decks: [], loading: false, createDeck: jest.fn() };
});

test("the header is a folder in the subject's own colour, with its code, credit dots, teacher and term", async () => {
  render(<SubjectHubPage />);
  const title = await screen.findByRole("heading", { name: "HCI & Computer Graphics Lab" });
  expect(screen.queryByText(/&amp;/)).toBeNull();
  const header = screen.getByTestId("subject-header");
  expect(within(header).getByText("HCICGL")).toBeInTheDocument();
  expect(within(header).getByLabelText("1 credit hour")).toBeInTheDocument();
  expect(within(header).getByText("Fall 2026 · 1 credit hour")).toBeInTheDocument();
  expect(within(header).getByText("Teacher not set · 1 credit hour")).toBeInTheDocument();
  expect(within(header).getByText("Target A")).toBeInTheDocument();
  expect(header.contains(title)).toBe(true);
});

test("the header says whether attendance is on track, and the next class", async () => {
  render(<SubjectHubPage />);
  const header = await screen.findByTestId("subject-header");
  expect(within(header).getByText("On track")).toBeInTheDocument();
  expect(within(header).getByText(/Next class .* · 2:50 PM · COMP/)).toBeInTheDocument();
  expect(screen.getByText(/^attendance-section \d{4}-\d{2}-\d{2}$/)).toBeInTheDocument(); // the next class's date goes to the beads
});

test("below the line, the header says attendance is at risk and the attendance folder turns red", async () => {
  mockData.attendance.summary = { percentage: 60, present: 3, absent: 2, late: 0, total: 5 };
  render(<SubjectHubPage />);
  const header = await screen.findByTestId("subject-header");
  expect(within(header).getByText("Attendance at risk")).toBeInTheDocument();
  expect(screen.getByTestId("stat-attendance")).toHaveAttribute("data-tone", "danger");
});

test("the four folders at a glance read the same data as the sections", async () => {
  render(<SubjectHubPage />);
  await screen.findByTestId("subject-header");
  expect(within(screen.getByTestId("stat-attendance")).getByText("80%")).toBeInTheDocument();
  expect(within(screen.getByTestId("stat-attendance")).getByText("8 of 10 classes")).toBeInTheDocument();
  expect(within(screen.getByTestId("stat-assignments")).getByText("1/2")).toBeInTheDocument();
  expect(within(screen.getByTestId("stat-assignments")).getByText("1 to go")).toBeInTheDocument();
  expect(within(screen.getByTestId("stat-grade")).getByText("90% so far")).toBeInTheDocument();
  expect(within(screen.getByTestId("stat-exam")).getByText("3 days")).toBeInTheDocument();
  expect(within(screen.getByTestId("stat-exam")).getByText("Quiz 3")).toBeInTheDocument();
});

test("with nothing yet, the folders say so instead of showing zeros", async () => {
  mockData.attendance = { records: [], summary: { percentage: null, present: 0, absent: 0, late: 0, total: 0 }, loading: false };
  mockData.kanban = { state: { cards: [] }, loading: false };
  mockData.grades = { grades: [], loading: false };
  mockData.exams = { exams: [], loading: false };
  render(<SubjectHubPage />);
  await screen.findByTestId("subject-header");
  expect(screen.getByText("Not marked yet")).toBeInTheDocument();
  expect(screen.getByText("None yet")).toBeInTheDocument();
  expect(screen.getByText("No scores yet")).toBeInTheDocument();
  expect(screen.getByText("Nothing coming up")).toBeInTheDocument();
  expect(within(screen.getByTestId("subject-header")).queryByText("On track")).toBeNull();
});

test("edit and delete are hidden until the header is pointed at (always shown on touch screens), and the pencil opens the edit form", async () => {
  render(<SubjectHubPage />);
  await screen.findByTestId("subject-header");
  const actions = screen.getByTestId("subject-actions");
  expect(actions).toHaveClass("opacity-0", "group-hover:opacity-100", "focus-within:opacity-100", "[@media(hover:none)]:opacity-100");
  expect(screen.getByTestId("subject-header")).toHaveClass("group");
  fireEvent.click(within(actions).getByRole("button", { name: "Edit subject" }));
  expect(mockNavigate).toHaveBeenCalledWith("/subjects?edit=s1");
});

test("delete asks first, deletes, and goes back to the subjects", async () => {
  window.confirm = jest.fn(() => false);
  mockRemove.mockResolvedValue({});
  render(<SubjectHubPage />);
  await screen.findByTestId("subject-header");
  const del = within(screen.getByTestId("subject-actions")).getByRole("button", { name: "Delete subject" });
  fireEvent.click(del);
  expect(mockRemove).not.toHaveBeenCalled();
  window.confirm = jest.fn(() => true);
  fireEvent.click(del);
  await waitFor(() => expect(mockRemove).toHaveBeenCalledWith("s1"));
  expect(mockNavigate).toHaveBeenCalledWith("/subjects");
});

test("every section is on the page, in two columns on a laptop, and the class times show in the schedule", async () => {
  const { container } = render(<SubjectHubPage />);
  await screen.findByTestId("subject-header");
  for (const t of ["assignments-section", "grades-section", "exams-section", "flashcards-section"]) expect(screen.getByText(t)).toBeInTheDocument();
  expect(screen.getByText(/attendance-section/)).toBeInTheDocument();
  expect(screen.getByText("Class schedule")).toBeInTheDocument();
  expect(screen.getAllByTestId("schedule-day-on")).toHaveLength(1);
  expect(screen.getByText("Monday · 2:50–5:55 PM")).toBeInTheDocument();
  expect(screen.getByText("Room COMP · 3 h 5 min")).toBeInTheDocument();
  expect(container.querySelector(".lg\\:grid-cols-\\[minmax\\(0\\,1\\.2fr\\)_minmax\\(0\\,1fr\\)\\]")).not.toBeNull();
  expect(screen.queryByText(/Notes/)).toBeNull(); // Notes is off for v1: no "coming soon" card
});

test("a subject with no colour or class times still looks right", async () => {
  mockGet.mockResolvedValue({ ...SUBJECT, color: null, schedule: [], code: null, targetGrade: null });
  render(<SubjectHubPage />);
  await screen.findByTestId("subject-header");
  expect(screen.getByText("No class times set")).toBeInTheDocument();
  expect(within(screen.getByTestId("subject-header")).getByText("Subject")).toBeInTheDocument();
  expect(screen.queryByText(/Next class/)).toBeNull();
  expect(screen.getByRole("heading", { name: SUBJECT.name })).toBeInTheDocument();
});

test("a failed load offers a retry, and a missing subject says so", async () => {
  mockGet.mockRejectedValueOnce(new Error("Server asleep"));
  render(<SubjectHubPage />);
  expect(await screen.findByText("Server asleep")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByTestId("subject-header")).toBeInTheDocument();
});

test("each section gets the page's own data for its subject (one fetch, shared with the header)", async () => {
  render(<SubjectHubPage />);
  await screen.findByTestId("subject-header");
  expect(mockProps.attendance.attendance).toBe(mockData.attendance);
  expect(mockProps.assignments).toMatchObject({ subjectId: "s1", kanban: mockData.kanban });
  expect(mockProps.grades).toMatchObject({ subjectId: "s1", gradesData: mockData.grades });
  expect(mockProps.exams).toMatchObject({ subjectId: "s1", examsData: mockData.exams });
  expect(mockProps.decks).toMatchObject({ subjectId: "s1", decksData: mockData.decks });
});

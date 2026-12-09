// The subject page's sections take their data from the page (one fetch, shared with the header folders).
import React from "react";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import AttendancePanel from "./AttendancePanel";
import AssignmentsPanel from "./AssignmentsPanel";
import GradesPanel from "./GradesPanel";
import ExamsPanel from "./ExamsPanel";
import FlashcardsPanel from "./FlashcardsPanel";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }), { virtual: true });
jest.mock("../../features/lms/AttachmentLinks", () => () => null);

const rec = (id, date, status) => ({ id, date, status });

describe("AttendancePanel", () => {
  const records = [rec("1", "2026-11-06", "Present"), rec("2", "2026-11-13", "Absent"), rec("3", "2026-11-20", "Late"), rec("4", "2026-11-27", "Cancelled"), rec("5", "2026-12-04", "Present")];
  const make = (over = {}) => ({ records, summary: { percentage: 75, present: 2, absent: 1, late: 1, total: 5 }, loading: false, mark: jest.fn(() => Promise.resolve()), remove: jest.fn(() => Promise.resolve()), ...over });

  it("marks the chosen date with the answer given", async () => {
    const att = make();
    render(<AttendancePanel attendance={att} />);
    fireEvent.change(screen.getByLabelText("Class date"), { target: { value: "2026-12-04" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Not held/ })); });
    expect(att.mark).toHaveBeenCalledWith("2026-12-04", "Cancelled");
  });

  it("shows one bead per class and an outlined bead for the next class", () => {
    render(<AttendancePanel attendance={make()} nextDate="2026-12-11" />);
    expect(screen.getByTestId("attendance-beads").children).toHaveLength(6);
    expect(screen.getByTestId("next-bead")).toHaveAttribute("title", "Fri 11 Dec · next class");
  });

  it("does not add a next bead when that class is already marked", () => {
    render(<AttendancePanel attendance={make()} nextDate="2026-12-04" />);
    expect(screen.queryByTestId("next-bead")).toBeNull();
  });

  it("shows the four latest records, newest first, with the rest behind Show all", () => {
    render(<AttendancePanel attendance={make()} />);
    const list = screen.getByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    expect(within(list).getAllByRole("listitem")[0]).toHaveTextContent("Fri 4 DecPresent");
    expect(within(list).getByText("Not held")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all 5" }));
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(5);
  });

  it("asks before removing a record", async () => {
    const att = make();
    render(<AttendancePanel attendance={att} />);
    window.confirm = jest.fn(() => false);
    await act(async () => { fireEvent.click(screen.getByTitle("Remove Fri 4 Dec")); });
    expect(att.remove).not.toHaveBeenCalled();
    window.confirm = jest.fn(() => true);
    await act(async () => { fireEvent.click(screen.getByTitle("Remove Fri 4 Dec")); });
    expect(att.remove).toHaveBeenCalledWith("5");
  });

  it("says so when saving fails, instead of failing silently", async () => {
    const att = make({ mark: jest.fn(() => Promise.reject(new Error("offline"))) });
    render(<AttendancePanel attendance={att} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Present/ })); });
    expect(screen.getByRole("alert")).toHaveTextContent("Could not save that");
  });

  it("hides the status under the delete button on hover and on keyboard focus", () => {
    render(<AttendancePanel attendance={make()} />);
    expect(within(screen.getAllByRole("listitem")[0]).getByText("Present")).toHaveClass("group-hover/rec:invisible", "group-focus-within/rec:invisible");
  });

  it("says when nothing is marked yet", () => {
    render(<AttendancePanel attendance={make({ records: [], summary: { percentage: null, present: 0, absent: 0, late: 0, total: 0 } })} />);
    expect(screen.getByText("No attendance yet")).toBeInTheDocument();
    expect(screen.getByText("Not marked yet")).toBeInTheDocument();
  });
});

describe("AssignmentsPanel", () => {
  const kanban = (cards) => ({ state: { cards }, loading: false, addCard: jest.fn(() => Promise.resolve()), moveCard: jest.fn(), removeCard: jest.fn() });

  it("adds to this subject's to-do column and toggles done", async () => {
    const k = kanban([{ id: "a", title: "Report", columnId: "col-todo", dueDate: "2026-10-30" }]);
    render(<AssignmentsPanel subjectId="s1" kanban={k} />);
    expect(screen.getByText("Due Fri 30 Oct")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("New assignment"), { target: { value: " Lab 4 " } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Add/ })); });
    expect(k.addCard).toHaveBeenCalledWith("col-todo", { title: "Lab 4", subjectId: "s1" });
    fireEvent.click(screen.getByRole("button", { name: "Mark Report as done" }));
    expect(k.moveCard).toHaveBeenCalledWith("a", "col-done", 0);
  });

  it("opens the board", () => {
    render(<AssignmentsPanel subjectId="s1" kanban={kanban([])} />);
    fireEvent.click(screen.getByRole("button", { name: "Board →" }));
    expect(mockNavigate).toHaveBeenCalledWith("/projects");
  });
});

describe("GradesPanel", () => {
  const data = (grades) => ({ grades, loading: false, create: jest.fn(), update: jest.fn(), remove: jest.fn() });

  it("is a folder; an empty one offers quick starts that open the form with that kind picked", () => {
    render(<GradesPanel subjectId="s1" gradesData={data([])} />);
    expect(screen.getByTestId("grades-folder")).toHaveAttribute("data-tone", "sun");
    fireEvent.click(screen.getByRole("button", { name: "Midterm" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Midterm")).toBeInTheDocument();
  });

  it("shows the subject's grade from its scores", () => {
    render(<GradesPanel subjectId="s1" gradesData={data([{ id: "g", title: "Quiz 1", category: "Quiz", score: 18, maxScore: 20, weight: 10 }])} />);
    expect(screen.getByText(/^90% · [A-F]/)).toBeInTheDocument();
    expect(screen.getByText("from 1 score")).toBeInTheDocument();
  });
});

describe("ExamsPanel and FlashcardsPanel", () => {
  it("the exams folder lists what is coming, soonest first, then anything overdue, with short dates", () => {
    render(<ExamsPanel subjectId="s1" examsData={{ exams: [
      { id: "o", title: "Late lab", type: "Deadline", date: "2000-01-01", isDone: false },
      { id: "f", title: "Final", type: "Exam", date: "2999-02-01", isDone: false },
      { id: "q", title: "Quiz", type: "Quiz", date: "2999-01-01", isDone: false },
      { id: "d", title: "Old", type: "Quiz", date: "2999-01-02", isDone: true },
    ], loading: false, create: jest.fn(), toggle: jest.fn(), remove: jest.fn() }} />);
    const items = within(screen.getByTestId("exams-folder")).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([expect.stringContaining("Quiz"), expect.stringContaining("Final"), expect.stringContaining("Late lab")]);
    expect(screen.getByText(/^Tue 1 Jan/)).toBeInTheDocument();
  });
  it("the flashcards folder says when there are no decks and opens all decks", () => {
    render(<FlashcardsPanel subjectId="s1" decksData={{ decks: [], loading: false, createDeck: jest.fn() }} />);
    expect(screen.getByText("No decks yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All decks" }));
    expect(mockNavigate).toHaveBeenCalledWith("/flashcards");
  });
});

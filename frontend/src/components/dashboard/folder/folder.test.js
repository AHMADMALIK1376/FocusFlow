import React from "react";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import { Folder, FOLDER_TONES, toneOf } from "./Folder";
import ClassFolderList from "./ClassFolderList";
import RoutineRing from "./RoutineRing";
import { AttendanceFolder, TodayClassFolder } from "./StatFolders";
import { NextExamFolder, AssignmentsCard } from "./RailCards";
import MascotFolder from "./MascotFolder";
import { PreferencesContext } from "../../../preferences/PreferencesProvider";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }), { virtual: true });

beforeEach(() => mockNavigate.mockClear());

describe("Folder", () => {
  it("draws the tab, the paper with its label and the pocket with the content", () => {
    render(<Folder testId="f" tone="info" label="Next exam" badge={<span>2/3</span>}><p>inside</p></Folder>);
    const f = screen.getByTestId("f");
    expect(f).toHaveAttribute("data-tone", "info");
    expect(f.querySelector("svg path")).not.toBeNull();
    expect(screen.getByText("Next exam")).toBeInTheDocument();
    expect(screen.getByText("2/3")).toBeInTheDocument();
    expect(screen.getByText("inside")).toBeInTheDocument();
  });

  it("gets a button laid over it only when it has somewhere to go, named by its action not its content", () => {
    const go = jest.fn();
    const { rerender } = render(<Folder testId="f" label="A"><p>x</p></Folder>);
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<Folder testId="f" label="A" actionLabel="Open A" onClick={go}><p>x</p></Folder>);
    expect(screen.getByTestId("f").tagName).toBe("DIV");
    const btn = screen.getByRole("button", { name: "Open A" });
    expect(btn).toBeEmptyDOMElement(); // no block content inside a button
    fireEvent.click(btn);
    expect(go).toHaveBeenCalled();
  });

  it("builds every tone from tokens (no colour codes), and an unknown tone falls back to coral", () => {
    Object.values(FOLDER_TONES).forEach((t) => Object.values(t).forEach((v) => {
      expect(v).toMatch(/var\(--/);
      expect(v).not.toMatch(/#[0-9a-f]{3}/i);
    }));
    expect(toneOf("nope")).toBe(FOLDER_TONES.coral);
  });
});

describe("ClassFolderList", () => {
  const classes = [
    { subjectId: "s2", subject: "Operating Systems", code: "CS205", creditHours: 3, startTime: "11:30", endTime: "12:45", room: "118", lecturer: "Mr. Zaidi" },
    { subjectId: "s1", subject: "Database Systems", code: "CS301", creditHours: 4, startTime: "09:00", endTime: "10:15", room: "204", lecturer: "Dr. Farah" },
    { subject: "Physics Lab", startTime: "14:00" },
  ];
  const attendance = { subjects: [
    { id: "s1", name: "Database Systems", percentage: 94, isAtRisk: false },
    { id: "s2", name: "Operating Systems", percentage: 65, isAtRisk: true },
  ] };

  it("lists today's classes by start time with code, credit dots, attendance, room, teacher and time", () => {
    render(<ClassFolderList classes={classes} attendance={attendance} />);
    const rows = screen.getAllByTestId("class-row");
    expect(rows.map((r) => within(r).getByText(/Systems|Lab/).textContent)).toEqual(["Database Systems", "Operating Systems", "Physics Lab"]);
    const db = rows[0];
    expect(within(db).getByText("CS301")).toBeInTheDocument();
    expect(within(db).getByLabelText("4 credit hours")).toBeInTheDocument();
    expect(within(db).getByText("94%")).toBeInTheDocument();
    expect(within(db).getByText("Room 204 · Dr. Farah")).toBeInTheDocument();
    expect(within(db).getByText("9:00–10:15 AM")).toBeInTheDocument();
  });

  it("makes a subject at risk a solid red folder and says so", () => {
    render(<ClassFolderList classes={classes} attendance={attendance} />);
    const os = screen.getAllByTestId("class-row")[1];
    expect(within(os).getByTestId("class-folder")).toHaveAttribute("data-tone", "danger");
    expect(within(os).getByText("Attendance at risk")).toBeInTheDocument();
    expect(within(screen.getAllByTestId("class-row")[0]).getByTestId("class-folder")).toHaveAttribute("data-tone", "coral");
  });

  it("leaves out what it does not know instead of inventing it", () => {
    render(<ClassFolderList classes={classes} attendance={attendance} />);
    const lab = screen.getAllByTestId("class-row")[2];
    expect(within(lab).getByText("—")).toBeInTheDocument();
    expect(within(lab).queryByLabelText(/credit hour/)).toBeNull();
    expect(within(lab).getByText("No room or teacher saved")).toBeInTheDocument();
  });

  it("opens the subject when a row is clicked", () => {
    render(<ClassFolderList classes={classes} attendance={attendance} />);
    fireEvent.click(within(screen.getAllByTestId("class-row")[0]).getByRole("button", { name: "Open Database Systems" }));
    expect(mockNavigate).toHaveBeenCalledWith("/subjects/s1");
  });

  it("says when there are no classes", () => {
    render(<ClassFolderList classes={[]} />);
    expect(screen.getByText(/No classes today/)).toBeInTheDocument();
  });
});

describe("AttendanceFolder", () => {
  afterEach(() => jest.useRealTimers());
  it("shows each subject in turn and turns red for one at risk", () => {
    jest.useFakeTimers();
    const summary = { overallPercentage: 80, subjects: [
      { id: "a", name: "Database Systems", percentage: 94, isAtRisk: false },
      { id: "b", name: "Operating Systems", percentage: 65, isAtRisk: true },
    ] };
    render(<AttendanceFolder summary={summary} />);
    expect(screen.getByText("94%")).toBeInTheDocument();
    expect(screen.getByTestId("attendance-folder")).toHaveAttribute("data-tone", "brand");
    act(() => { jest.advanceTimersByTime(5000); });
    expect(screen.getByText("65%")).toBeInTheDocument();
    expect(screen.getByText("Operating Systems attendance")).toBeInTheDocument();
    expect(screen.getByTestId("attendance-folder")).toHaveAttribute("data-tone", "danger");
  });

  it("holds still while the pointer or the keyboard is on it", () => {
    jest.useFakeTimers();
    const summary = { subjects: [
      { id: "a", name: "Database Systems", percentage: 94 },
      { id: "b", name: "Operating Systems", percentage: 65 },
    ] };
    render(<AttendanceFolder summary={summary} />);
    const folder = screen.getByTestId("attendance-folder");
    fireEvent.mouseEnter(folder);
    act(() => { jest.advanceTimersByTime(15000); });
    expect(screen.getByText("94%")).toBeInTheDocument();
    fireEvent.mouseLeave(folder);
    fireEvent.focus(screen.getByRole("button", { name: "Open attendance" }));
    act(() => { jest.advanceTimersByTime(15000); });
    expect(screen.getByText("94%")).toBeInTheDocument();
    fireEvent.blur(screen.getByRole("button", { name: "Open attendance" }));
    act(() => { jest.advanceTimersByTime(5000); });
    expect(screen.getByText("65%")).toBeInTheDocument();
  });

  it("says when nothing is marked yet", () => {
    render(<AttendanceFolder summary={{ subjects: [] }} />);
    expect(screen.getByText("No attendance marked yet")).toBeInTheDocument();
  });
});

describe("TodayClassFolder", () => {
  it("calls a day with no classes a free day", () => {
    render(<TodayClassFolder classes={[]} />);
    expect(screen.getByText("Free day")).toBeInTheDocument();
  });
  it("shows a class still to come", () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 9, 10, 0));
    render(<TodayClassFolder classes={[{ subject: "Late Lecture", startTime: "11:00", endTime: "12:00", room: "9" }]} />);
    jest.useRealTimers();
    expect(screen.getByText("Late Lecture")).toBeInTheDocument();
    expect(screen.getByText(/Room 9/)).toBeInTheDocument();
  });
});

describe("RoutineRing", () => {
  it("draws one slice per item on today's routine and counts what is done", () => {
    const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];
    const routines = [
      { id: "a", activity: "Lunch", time: "13:00", repeatOn: [day], dayColors: {}, completedDays: [] },
      { id: "b", activity: "Gym", time: "21:00", repeatOn: [day], completedDays: [] },
      { id: "c", activity: "Not today", time: "09:00", repeatOn: [] },
    ];
    render(<RoutineRing routines={routines} />);
    expect(screen.getAllByTestId("routine-slice")).toHaveLength(2);
    expect(screen.getByText("0/2")).toBeInTheDocument();
    expect(screen.getByLabelText("Routine timeline")).toBeInTheDocument();
  });
  it("gives every slice its own colour when the server sent the same default colour for all", () => {
    const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];
    const same = (id) => ({ id, activity: id, time: "10:00", repeatOn: [day], dayColors: { [day]: "#6366f1" }, completedDays: [] });
    render(<RoutineRing routines={[same("a"), same("b"), same("c")]} />);
    const strokes = screen.getAllByTestId("routine-slice").map((c) => c.style.stroke);
    expect(new Set(strokes).size).toBe(3);
  });

  it("says when the routine is empty today", () => {
    render(<RoutineRing routines={[]} />);
    expect(screen.queryAllByTestId("routine-slice")).toHaveLength(0);
    expect(screen.getByText("Nothing on your routine today.")).toBeInTheDocument();
  });
});

describe("rail cards", () => {
  const plus = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  it("the next exam folder shows days left for the nearest exam and lists the next ones", () => {
    render(<NextExamFolder exams={[
      { id: "2", title: "Midterm", date: plus(5) },
      { id: "1", title: "DB quiz", date: plus(1), location: "Room 204" },
      { id: "0", title: "Old", date: plus(-3) },
    ]} />);
    expect(screen.getByText("day left")).toBeInTheDocument();
    expect(screen.getByText("DB quiz · Room 204")).toBeInTheDocument();
    expect(screen.getByText("5 days")).toBeInTheDocument();
    expect(screen.queryByText("Old")).toBeNull();
  });
  it("the folder puts a real exam ahead of a nearer plain deadline, and names a deadline when that is all there is", () => {
    const { unmount } = render(<NextExamFolder exams={[
      { id: "d", title: "Upload slides", type: "deadline", date: plus(1) },
      { id: "q", title: "OS quiz", type: "quiz", date: plus(4) },
    ]} />);
    expect(screen.getByText("Next exam")).toBeInTheDocument();
    expect(screen.getByText("OS quiz")).toBeInTheDocument();
    expect(screen.queryByText("Upload slides")).toBeNull();
    unmount();
    render(<NextExamFolder exams={[{ id: "d", title: "Upload slides", type: "deadline", date: plus(1) }]} />);
    expect(screen.getByText("Next deadline")).toBeInTheDocument();
  });

  it("the next exam folder is all clear with nothing coming up", () => {
    render(<NextExamFolder exams={[]} />);
    expect(screen.getByText("All clear")).toBeInTheDocument();
  });
  it("the assignments card lists the open ones with their due date", () => {
    render(<AssignmentsCard tasks={[
      { id: "a", title: "Report", completed: false, date: plus(1) },
      { id: "b", title: "Form", completed: true, date: plus(1) },
    ]} />);
    expect(screen.getByText("Report")).toBeInTheDocument();
    expect(screen.getByText("Due tomorrow")).toBeInTheDocument();
    expect(screen.queryByText("Form")).toBeNull();
  });
  it("the assignments card says when everything is done", () => {
    render(<AssignmentsCard tasks={[{ id: "b", title: "Form", completed: true }]} />);
    expect(screen.getByText("Everything is done.")).toBeInTheDocument();
  });
});

describe("MascotFolder", () => {
  const wrap = (profile, updateProfile = jest.fn()) => render(
    <PreferencesContext.Provider value={{ profile, updateProfile }}><MascotFolder /></PreferencesContext.Provider>
  );
  it("shows the chosen mascot with the student's badge, and opens the picker", () => {
    wrap({ mascot: "cap", segment: "Gen Z" });
    const folder = screen.getByTestId("mascot-folder");
    expect(folder.querySelector('img[src="/mascots/cap.webp"]')).not.toBeNull();
    expect(screen.getByText("Gen Z")).toBeInTheDocument();
    expect(screen.getByText("Cap")).toBeInTheDocument();
    fireEvent.click(folder);
    expect(screen.getByText("Choose your mascot")).toBeInTheDocument();
  });
  it("says Student and invites a pick when there is no mascot yet", () => {
    wrap({});
    expect(screen.getByText("Student")).toBeInTheDocument();
    expect(screen.getByText("Pick a mascot")).toBeInTheDocument();
  });
});

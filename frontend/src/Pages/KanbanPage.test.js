import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import KanbanPage, { LIST_MAX, visibleOnly } from "./KanbanPage";
import { ToastProvider } from "../components/ui";

const mockMove = jest.fn();
const mockAdd = jest.fn();
const mockRemove = jest.fn();
jest.mock("../features/kanban/useKanban", () => ({
  useKanban: () => ({ state: global.__board(), loading: false, addCard: (...a) => global.__add(...a), updateCard: jest.fn(), removeCard: (...a) => global.__remove(...a), moveCard: (...a) => global.__move(...a), refresh: jest.fn() }),
}));
jest.mock("../features/subjects/useSubjects", () => ({
  useSubjects: () => ({ subjects: [{ id: "ai", name: "Artificial Intelligence", color: "#2f9a6a" }, { id: "web", name: "Web Engineering Lab", color: "#8a5cd6" }] }),
}));
jest.mock("../features/scanner/ScanImportModal", () => () => null);
jest.mock("../components/common/PageMascot", () => () => null);
jest.mock("../features/lms/AttachmentLinks", () => () => null);

const COLUMNS = [{ id: "col-todo", title: "To Do" }, { id: "col-doing", title: "In Progress" }, { id: "col-done", title: "Done" }];
const card = (id, columnId, order, extra = {}) => ({ id, columnId, order, title: id, note: "", ...extra });
const BOARD = {
  columns: COLUMNS,
  cards: [
    card("Assignment no 1", "col-todo", 0, { subjectId: "ai", subjectName: "Artificial Intelligence", dueDate: "2020-10-30", note: "From your LMS" }),
    card("Assignment # 1", "col-todo", 1, { subjectId: "web", subjectName: "Web Engineering Lab", dueDate: "2999-01-01" }),
    ...Array.from({ length: 8 }, (_, i) => card(`Lab ${i + 1}`, "col-done", i, { subjectId: "web", subjectName: "Web Engineering Lab", dueDate: "2020-10-22" })),
  ],
};

beforeAll(() => { global.__move = mockMove; global.__add = mockAdd; global.__remove = mockRemove; });
beforeEach(() => { global.__board = () => BOARD; mockMove.mockClear(); mockAdd.mockClear(); mockRemove.mockClear(); });

const page = () => render(<ToastProvider><KanbanPage /></ToastProvider>);

test("the summary strip replaces the stat tiles, bar chart and gauge", () => {
  page();
  const strip = screen.getByRole("region", { name: "Assignments in numbers" });
  expect(within(strip).getByText("10")).toBeInTheDocument();
  expect(within(strip).getByText("8 of 10 done")).toBeInTheDocument();
  expect(within(strip).getByText("80%")).toBeInTheDocument();
  expect(within(strip).getByText("1 overdue")).toBeInTheDocument();
  expect(screen.queryByText(/project analytics/i)).toBeNull();
});

test("each column is a folder with its count, and long columns scroll inside it", () => {
  page();
  expect(screen.getByTestId("column-col-todo")).toHaveTextContent("TO DO · 2");
  expect(screen.getByTestId("column-col-doing")).toHaveTextContent("IN PROGRESS · 0");
  expect(screen.getByTestId("column-col-done")).toHaveTextContent("DONE · 8");
  expect(screen.getByTestId("column-col-done")).toHaveAttribute("data-tone", "sage");
  const list = screen.getByTestId("list-col-done");
  expect(list.style.maxHeight).toBe(LIST_MAX);
  expect(list).toHaveClass("overflow-y-auto", "hover-scroll");
  expect(within(list).getAllByTestId("task-card")).toHaveLength(8);
  expect(screen.getByText(/Nothing running\. Drag a task here when you start it\./)).toBeInTheDocument();
});

test("cards show the subject and a due chip: red when overdue, plain once done", () => {
  page();
  const overdue = screen.getByText("Overdue since Oct 30");
  expect(overdue).toHaveAttribute("data-tone", "overdue");
  expect(screen.getAllByText("Oct 22")[0]).toHaveAttribute("data-tone", "done");
  expect(screen.getByText(/Due \w{3}, Jan 1/)).toHaveAttribute("data-tone", "later");
});

test("the subject chips filter the cards; the counts stay the whole column's", () => {
  page();
  const chip = screen.getByRole("button", { name: "Artificial Intelligence" });
  expect(chip).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(chip);
  expect(chip).toHaveAttribute("aria-pressed", "true");
  expect(screen.getAllByTestId("task-card")).toHaveLength(1);
  expect(screen.getByTestId("column-col-done")).toHaveTextContent("DONE · 8");
  expect(screen.getByText("Nothing for this subject here.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "All subjects" }));
  expect(screen.getAllByTestId("task-card")).toHaveLength(10);
});

test("adding to a column, and deleting a card, reach the board", () => {
  page();
  fireEvent.change(screen.getByLabelText("Add a task to In Progress"), { target: { value: "Write report" } });
  fireEvent.click(screen.getByRole("button", { name: "Add to In Progress" }));
  expect(mockAdd).toHaveBeenCalledWith("col-doing", { title: "Write report" });
  fireEvent.click(screen.getByRole("button", { name: "Delete Assignment # 1" }));
  expect(mockRemove).toHaveBeenCalledWith("Assignment # 1");
});

test("every card has a drag handle named for it", () => {
  page();
  expect(screen.getByRole("button", { name: "Drag Assignment no 1" })).toBeInTheDocument();
});

test("a card scrolled out of its folder's list is not a drop target; columns and visible cards are", () => {
  const list = document.createElement("ul");
  list.setAttribute("data-scroll-list", "");
  list.getBoundingClientRect = () => ({ top: 100, bottom: 400 });
  const item = (top) => { const li = document.createElement("li"); li.getBoundingClientRect = () => ({ top, bottom: top + 80 }); list.appendChild(li); return { id: top, node: { current: li } }; };
  const column = { id: "col-todo", node: { current: document.createElement("div") } };
  const seen = item(150);
  const hidden = item(520);
  expect(visibleOnly([column, seen, hidden]).map((c) => c.id)).toEqual(["col-todo", 150]);
});

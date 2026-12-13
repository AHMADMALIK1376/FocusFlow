// After a subject is added or the timetable is imported, the new subject shows up in the timetable on its day.
import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import SubjectsPage from "./SubjectsPage";
import { ToastProvider } from "../components/ui";

const mockMade = (id, code, day) => ({ id, code, name: `Course ${code}`, color: "#E86562", instructor: "Dr. A", creditHours: 3, schedule: [{ id: `${id}x`, day, start: "09:00", end: "10:00", room: "LR1" }] });

jest.mock("../features/subjects/useSubjects", () => {
  const React = require("react");
  return {
    useSubjects: () => {
      const [subjects, setSubjects] = React.useState([global.__mk("s1", "CS100", "Monday")]);
      return {
        subjects, archived: [], loading: false, error: "",
        refresh: async () => setSubjects((l) => [...l, global.__mk("s3", "CS300", "Friday")]),
        create: async () => setSubjects((l) => [...l, global.__mk("s2", "CS200", "Tuesday")]),
        update: jest.fn(), remove: jest.fn(), setArchived: jest.fn(),
      };
    },
  };
});
jest.mock("../features/subjects/useSubjectStats", () => ({ useSubjectStats: () => ({ stats: { subjects: [] } }) }));
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../features/subjects/TimetableImportModal", () => ({ open, onImported }) => (open ? <button onClick={() => onImported("Imported")}>fake import</button> : null));
jest.mock("../services/api", () => ({ subjectAPI: {} }));
jest.mock("../components/context/AppContext", () => ({ useApp: () => ({ refreshSubjectData: jest.fn() }) }));

beforeAll(() => { global.__mk = mockMade; });

const page = () => render(<ToastProvider><SubjectsPage /></ToastProvider>);
const dayHas = (day, re) => within(screen.getByTestId(`day-${day}`)).queryByRole("button", { name: re });

test("adding a subject puts its class in the timetable", async () => {
  page();
  expect(dayHas("Monday", /^CS100 Course CS100/)).toBeInTheDocument();
  expect(dayHas("Tuesday", /^CS200/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Add subject/ }));
  fireEvent.change(screen.getByPlaceholderText("e.g. Data Structures"), { target: { value: "Course CS200" } });
  const save = screen.getAllByRole("button", { name: "Add subject" });
  fireEvent.click(save[save.length - 1]);
  await waitFor(() => expect(dayHas("Tuesday", /^CS200 Course CS200/)).toBeInTheDocument());
});

test("after the timetable import the new subject is in the timetable", async () => {
  page();
  fireEvent.click(screen.getByRole("button", { name: /Import timetable/ }));
  fireEvent.click(screen.getByText("fake import"));
  await waitFor(() => expect(dayHas("Friday", /^CS300 Course CS300/)).toBeInTheDocument());
});

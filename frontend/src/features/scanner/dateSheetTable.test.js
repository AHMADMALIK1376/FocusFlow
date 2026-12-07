// A date sheet is a multi-column portal table too (Course Code, Course Title,
// Date, Time, Location, ...), so it must be read by word position the same
// way the registered-courses timetable is — see ScanImportModal's TABLE_KINDS.
// This builds synthetic word boxes in that shape (not real OCR output) and
// checks the whole pipeline: rebuildRows -> scanDateSheet.
import { rebuildRows } from "./tableLayout";
import { scanDateSheet } from "./parseDateSheet";

const CHAR = 9;
const COLS = { num: 20, code: 50, title: 150, date: 800, time: 900, location: 1020 };

function lineWords(line, col, cy, h = 18) {
  let x = COLS[col];
  return line.split(" ").filter(Boolean).map((t) => {
    const w = { text: t, bbox: { x0: x, x1: x + t.length * CHAR, y0: cy - h / 2, y1: cy + h / 2 } };
    x += (t.length + 1) * CHAR;
    return w;
  });
}

// The student's own date sheet: Course Code | Course Title | Date | Time | Location | Seat | Invigilator Sig
const ROWS = [
  ["1", "CMC381L", "ARTIFICAL INTELLIGENCE LAB", "", "", "", "", ""],
  ["2", "CSC312L", "WEB ENGINEERING LAB", "", "", "", "", ""],
  ["3", "CSC332L", "ADVANCE DATABASE MANAGEMENT SYSTEMS LAB", "", "", "", "", ""],
  ["4", "CSC382L", "HCI & COMPUTER GRAPHICS LAB", "", "", "", "", ""],
  ["5", "CSC452L", "COMPILER CONSTRUCTION LAB", "", "", "", "", ""],
  ["6", "CSC467", "INTERNET OF THINGS", "01-12-2026", "01:30-03:00PM", "LAB-13", "", ""],
  ["7", "CSC382", "HCI & COMPUTER GRAPHICS", "03-12-2026", "08:30-10:00AM", "LR-16", "", ""],
  ["8", "CSC332", "ADVANCE DATABASE MANAGEMENT SYSTEMS", "04-12-2026", "11:00-12:30NOON", "LR-31", "", ""],
  ["9", "CSC452", "COMPILER CONSTRUCTION", "07-12-2026", "11:00-12:30NOON", "LR-6", "", ""],
  ["10", "CMC381", "ARTIFICAL INTELLIGENCE", "08-12-2026", "11:00-12:30NOON", "LR-17", "", ""],
  ["11", "CSC312", "WEB ENGINEERING", "30-11-2026", "04:00-05:30PM", "LR-29", "", ""],
];

const HEADER = { num: "#", code: "Course Code", title: "Course Title", date: "Date", time: "Time", location: "Location" };

function buildWords() {
  const words = [];
  let y = 40;
  Object.keys(COLS).forEach((c) => words.push(...lineWords(HEADER[c], c, y)));
  y += 40;
  ROWS.forEach((r) => {
    const [num, code, title, date, time, loc] = r;
    words.push(...lineWords(num, "num", y));
    words.push(...lineWords(code, "code", y));
    words.push(...lineWords(title, "title", y));
    if (date) words.push(...lineWords(date, "date", y));
    if (time) words.push(...lineWords(time, "time", y));
    if (loc) words.push(...lineWords(loc, "location", y));
    y += 30;
  });
  return words;
}

test("a date-sheet screenshot's columns are rebuilt by position, not run together", () => {
  const rebuilt = rebuildRows(buildWords());
  expect(rebuilt).not.toBeNull();
  const lines = rebuilt.split("\n");
  expect(lines).toHaveLength(ROWS.length);
  // Each row's course code and title land in separate cells (the original bug
  // ran every column of a row into one unreadable cell).
  expect(lines[2].split("\t")[0]).toContain("CSC332L");
  expect(lines[2].split("\t")[1]).toContain("ADVANCE DATABASE MANAGEMENT SYSTEMS LAB");
});

test("scanDateSheet turns the rebuilt table into real exams", () => {
  const rebuilt = rebuildRows(buildWords());
  const { rows } = scanDateSheet(rebuilt);
  const byCode = (c) => rows.find((r) => r.code === c);
  expect(rows.length).toBeGreaterThanOrEqual(5);
  expect(byCode("CSC467")).toMatchObject({ date: "2026-12-01", type: "Exam" });
  expect(byCode("CSC382")).toMatchObject({ date: "2026-12-03", location: expect.stringContaining("16") });
});

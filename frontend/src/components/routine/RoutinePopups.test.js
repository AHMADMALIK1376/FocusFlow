import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AddRoutinePopup from "./AddRoutinePopup";
import EditRoutinePopup from "./EditRoutinePopup";
import DeleteRoutinePopup from "./DeleteRoutinePopup";

const GYM = { id: "r1", activity: "Gym", time: "18:00", repeatOn: ["Mon", "Wed", "Fri"], color: "#22c55e", dayColors: {}, completedDays: [] };
const READ = { id: "r2", activity: "Reading", time: "21:00", repeatOn: ["Wed"], color: "#3b82f6", dayColors: {}, completedDays: [] };

describe("AddRoutinePopup", () => {
  it("checks the fields, then adds the activity", async () => {
    const onAdd = jest.fn().mockResolvedValue();
    render(<AddRoutinePopup open onClose={() => {}} onAdd={onAdd} initialColor="#22c55e" count={3} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/3 activities in your weekly routine/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add to routine" }));
    expect(await screen.findByText("Give the activity a name.")).toBeInTheDocument();
    expect(onAdd).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("What"), { target: { value: "Morning gym" } });
    fireEvent.click(screen.getByRole("button", { name: "Morning" }));
    fireEvent.click(screen.getByRole("button", { name: "Weekdays" }));
    fireEvent.click(screen.getByRole("button", { name: "Add to routine" }));
    await waitFor(() => expect(onAdd).toHaveBeenCalled());
    const data = onAdd.mock.calls[0][0];
    expect(data).toMatchObject({ activity: "Morning gym", time: "07:00", repeatOn: ["Mon", "Tue", "Wed", "Thu", "Fri"] });
    expect(Object.values(data.dayColors)).toEqual(Array(5).fill("#22c55e"));
  });

  it("asks for a day, shows a server error, and closes on Escape", async () => {
    const onClose = jest.fn();
    const onAdd = jest.fn().mockRejectedValue(new Error("Server said no"));
    render(<AddRoutinePopup open onClose={onClose} onAdd={onAdd} initialColor="#22c55e" count={0} />);
    fireEvent.change(screen.getByLabelText("What"), { target: { value: "Gym" } });
    fireEvent.change(screen.getByLabelText("At"), { target: { value: "09:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to routine" }));
    expect(await screen.findByText("Pick at least one day.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tue" }));
    fireEvent.click(screen.getByRole("button", { name: "Add to routine" }));
    expect(await screen.findByText("Server said no")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("renders nothing when closed", () => {
    render(<AddRoutinePopup open={false} onClose={() => {}} onAdd={() => {}} count={0} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("EditRoutinePopup", () => {
  it("saves the changed name, time and days", () => {
    const onSave = jest.fn();
    render(<EditRoutinePopup routine={GYM} onClose={() => {}} onSave={onSave} onDelete={() => {}} />);
    expect(screen.getByText(/Edit "Gym"/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("What"), { target: { value: "Evening gym" } });
    fireEvent.click(screen.getByRole("button", { name: "Fri" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onSave).toHaveBeenCalledWith("r1", expect.objectContaining({ activity: "Evening gym", time: "18:00", repeatOn: ["Mon", "Wed"] }));
  });

  it("asks for a time, sends one save at a time, and moves the colour with arrow keys", async () => {
    let finish;
    const onSave = jest.fn(() => new Promise((r) => { finish = r; }));
    render(<EditRoutinePopup routine={GYM} onClose={() => {}} onSave={onSave} onDelete={() => {}} />);
    const green = screen.getByRole("radio", { name: "Green" });
    expect(green).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("radio", { name: "Rose" })).toHaveAttribute("tabindex", "-1");
    fireEvent.keyDown(green, { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "Rose" })).toHaveAttribute("aria-checked", "true");
    fireEvent.change(screen.getByLabelText("At"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Pick a time.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("At"), { target: { value: "08:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onSave).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() => expect(screen.getByRole("button", { name: "Save changes" })).not.toBeDisabled());
  });

  it("keeps at least one day and offers delete", () => {
    const onSave = jest.fn();
    const onDelete = jest.fn();
    render(<EditRoutinePopup routine={READ} onClose={() => {}} onSave={onSave} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole("button", { name: "Wed" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Keep at least one day.")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete activity" }));
    expect(onDelete).toHaveBeenCalled();
  });
});

describe("DeleteRoutinePopup", () => {
  it("starts on the day it was opened from and removes only that day", () => {
    const onDelete = jest.fn();
    render(<DeleteRoutinePopup routine={GYM} allRoutines={[GYM, READ]} day="Wed" onClose={() => {}} onDelete={onDelete} />);
    expect(screen.getByTestId("remove-summary")).toHaveTextContent("Gym will be removed from Wednesday. It stays on Monday and Friday.");
    fireEvent.click(screen.getByRole("button", { name: "Remove from Wednesday" }));
    expect(onDelete).toHaveBeenCalledWith("r1", ["Wed"]);
  });

  it("removes an activity completely, or clears the whole week", async () => {
    const onDelete = jest.fn();
    render(<DeleteRoutinePopup routine={GYM} allRoutines={[GYM, READ]} totalCount={9} onClose={() => {}} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove completely" }));
    expect(onDelete).toHaveBeenLastCalledWith("r1", "all");
    fireEvent.click(screen.getAllByRole("button", { name: "Clear the whole week" })[0]);
    // the whole week, not just the activities of the day it was opened from
    expect(screen.getByTestId("remove-summary")).toHaveTextContent(/Every activity \(9\)/);
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Clear the whole week" }).pop()).not.toBeDisabled());
    const buttons = screen.getAllByRole("button", { name: "Clear the whole week" });
    fireEvent.click(buttons[buttons.length - 1]);
    expect(onDelete).toHaveBeenLastCalledWith("ALL_ROUTINES", "entireWeek");
  });
});

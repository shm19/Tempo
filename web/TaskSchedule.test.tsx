import { fireEvent, render, screen } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { TaskSchedule } from "./TaskSchedule";
import { dayKey, taskDraft } from "./model";
import { gregorianCalendar } from "./calendar";
import { CalendarProvider } from "./CalendarContext";
const { longDate } = gregorianCalendar;
const button = (name: string) => screen.getByRole("button", { name });
const click = (name: string) => fireEvent.click(button(name));
function setup() {
  const value = {
    ...taskDraft("Plan", "2028-01-31", "Work"),
    id: 5,
    version: 3,
    data: {
      list: "Work",
      priority: 2,
      monthDay: 31,
      repeat: "monthly" as const,
      time: "00:10",
      lead: 15,
      reminder: "2028-01-30T23:55",
    },
  };
  const onChange = vi.fn();
  render(<TaskSchedule value={value} onChange={onChange} />);
  click("Schedule task");
  return onChange;
}
it("stages changes and carries the reminder across a leap year boundary", () => {
  const save = setup();
  click("Next month");
  click(longDate("2028-02-29"));
  click("Duration");
  const estimate = screen.getByLabelText("Estimate (min)") as HTMLInputElement;
  expect(estimate.value).toBe("");
  fireEvent.change(estimate, { target: { value: "45" } });
  expect(save).not.toHaveBeenCalled();
  click("OK");
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      id: 5,
      version: 3,
      date: "2028-02-29",
      data: expect.objectContaining({
        priority: 2,
        monthDay: undefined,
        minutes: 45,
        reminder: "2028-02-28T23:55",
      }),
    }),
  );
});
it("discards changes on Escape and outside clicks, and clears only schedule fields", () => {
  const save = setup();
  click("Tomorrow");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  click("Schedule task");
  expect(button(longDate("2028-01-31")).getAttribute("aria-pressed")).toBe(
    "true",
  );
  fireEvent.pointerDown(document.body);
  expect(save).not.toHaveBeenCalled();
  click("Schedule task");
  click("Next month");
  click("Clear");
  expect(
    button(longDate(dayKey(new Date()))).getAttribute("aria-pressed"),
  ).toBe("false");
  click("OK");
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      date: "",
      data: expect.objectContaining({
        list: "Work",
        priority: 2,
        time: undefined,
        repeat: undefined,
        lead: undefined,
        reminder: undefined,
      }),
    }),
  );
});
it("rejects fractional estimates and lets the user remove an estimate", () => {
  const save = setup();
  click("Duration");
  fireEvent.change(screen.getByLabelText("Estimate (min)"), {
    target: { value: "0.5" },
  });
  click("OK");
  expect(save).not.toHaveBeenCalled();
  click("Remove estimate");
  click("OK");
  expect(save.mock.calls[0][0].data.minutes).toBeUndefined();
});
it("keeps a staged schedule open when dismissing a nested picker and saves an exact reminder", () => {
  const save = setup();
  click("Reminder");
  click("Choose reminder");
  const popup = screen.getByRole("dialog", { name: "Choose reminder" });
  fireEvent.keyDown(popup, { key: "Escape" });
  expect(screen.getByRole("dialog", { name: "Task schedule" })).toBeTruthy();
  click("Choose reminder");
  const day = screen
    .getByRole("dialog", { name: "Choose reminder" })
    .querySelector('button[data-day="2028-01-30"]')!;
  fireEvent.keyDown(day, { key: "ArrowRight" });
  expect(document.activeElement?.getAttribute("data-day")).toBe("2028-01-31");
  fireEvent.click(document.activeElement!);
  fireEvent.click(screen.getByRole("combobox", { name: "Minute" }));
  fireEvent.click(screen.getByRole("option", { name: "23" }));
  click("Set reminder");
  expect(save).not.toHaveBeenCalled();
  click("OK");
  expect(save.mock.calls[0][0].data.reminder).toBe("2028-01-31T23:23");
});
it("edits start and duration together, previews overnight finish and shifts the reminder", () => {
  const save = setup();
  click("Time");
  const duration = screen.getByLabelText<HTMLInputElement>("Duration (min)");
  expect(duration.value).toBe("");
  expect(screen.queryByRole("status")).toBeNull();
  fireEvent.change(duration, { target: { value: "60" } });
  expect(screen.getByRole("status").textContent).toBe("Ends at 01:10");
  click("Start time");
  fireEvent.click(screen.getByRole("combobox", { name: "Hour" }));
  fireEvent.click(screen.getByRole("option", { name: "23" }));
  click("Set time");
  expect(screen.getByRole("status").textContent).toBe("Ends at 00:10 next day");
  click("Duration");
  expect(screen.getAllByRole("spinbutton")).toHaveLength(1);
  expect(screen.getByLabelText<HTMLInputElement>("Estimate (min)").value).toBe(
    "60",
  );
  click("45m");
  click("Date");
  expect(screen.getByRole("status").textContent).toBe("Ends at 23:55");
  expect(save).not.toHaveBeenCalled();
  click("OK");
  expect(save.mock.calls[0][0].data).toMatchObject({
    time: "23:10",
    minutes: 45,
    reminder: "2028-01-31T22:55",
  });
});
it("keeps invalid duration in the time controls and supports start without an estimate", () => {
  const save = setup();
  click("Time");
  fireEvent.change(screen.getByLabelText("Duration (min)"), {
    target: { value: "1441" },
  });
  click("OK");
  expect(save).not.toHaveBeenCalled();
  expect(button("Time").getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("alert")).toBeTruthy();
  click("Remove estimate");
  click("OK");
  expect(save.mock.calls[0][0].data.time).toBe("00:10");
  expect(save.mock.calls[0][0].data.minutes).toBeUndefined();
});
it("keeps an estimate independent of the date when no start is set", () => {
  const save = setup();
  click("Clear");
  click("Time");
  click("15m");
  expect(screen.queryByRole("status")).toBeNull();
  click("OK");
  expect(save.mock.calls[0][0]).toMatchObject({
    date: "",
    data: { minutes: 15, time: undefined },
  });
});
it("switches schedule sections by keyboard without committing the draft", () => {
  const save = setup();
  fireEvent.keyDown(button("Date"), { key: "ArrowRight" });
  expect(document.activeElement).toBe(button("Duration"));
  expect(screen.getByLabelText("Estimate (min)")).toBeTruthy();
  fireEvent.keyDown(button("Duration"), { key: "Escape" });
  expect(document.activeElement).toBe(button("Schedule task"));
  expect(save).not.toHaveBeenCalled();
});

it("labels Monthly with the Shamsi day only under Shamsi", () => {
  const value = {
    ...taskDraft("Rent", "2026-12-17", "Work"),
    id: 6,
    version: 1,
    data: { list: "Work", repeat: "monthly" as const },
  };
  const view = (system: "gregorian" | "shamsi") =>
    render(
      <CalendarProvider system={system}>
        <TaskSchedule value={value} onChange={vi.fn()} />
      </CalendarProvider>,
    );
  const first = view("shamsi");
  fireEvent.click(screen.getByRole("button", { name: "Schedule task" }));
  fireEvent.click(screen.getByRole("button", { name: "Repeat" }));
  expect(
    screen.getByRole("combobox", { name: "Repeat" }).textContent,
  ).toContain("Monthly on day 26");
  first.unmount();
  view("gregorian");
  fireEvent.click(screen.getByRole("button", { name: "Schedule task" }));
  fireEvent.click(screen.getByRole("button", { name: "Repeat" }));
  expect(screen.getByRole("combobox", { name: "Repeat" }).textContent).toBe(
    "Monthly",
  );
});

it("ignores a stored monthly day made under another calendar", () => {
  const value = {
    ...taskDraft("Rent", "2026-12-17", "Work"),
    id: 7,
    version: 1,
    data: {
      list: "Work",
      repeat: "monthly" as const,
      monthDay: 31,
      monthCal: "gregorian" as const,
    },
  };
  render(
    <CalendarProvider system="shamsi">
      <TaskSchedule value={value} onChange={vi.fn()} />
    </CalendarProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Schedule task" }));
  fireEvent.click(screen.getByRole("button", { name: "Repeat" }));
  expect(
    screen.getByRole("combobox", { name: "Repeat" }).textContent,
  ).toContain("Monthly on day 26");
});

it("saves each choice in the task pane without an OK button", () => {
  const save = vi.fn();
  render(
    <TaskSchedule
      live
      value={taskDraft("Plan", "2028-01-31", "Work")}
      onChange={save}
    />,
  );
  click("Schedule task");
  click("Duration");
  expect(screen.queryByRole("button", { name: "OK" })).toBeNull();
  click("30m");
  expect(save.mock.calls[0][0].data.minutes).toBe(30);
});

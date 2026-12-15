import { fireEvent, render, screen } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { TaskSchedule } from "./TaskSchedule";
import { dayKey, taskDraft } from "./model";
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
  click("2028-02-29");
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
  expect(button("2028-01-31").getAttribute("aria-pressed")).toBe("true");
  fireEvent.pointerDown(document.body);
  expect(save).not.toHaveBeenCalled();
  click("Schedule task");
  click("Next month");
  click("Clear");
  expect(button(dayKey(new Date())).getAttribute("aria-pressed")).toBe("false");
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
    .querySelector('button[aria-label="2028-01-30"]')!;
  fireEvent.keyDown(day, { key: "ArrowRight" });
  expect(document.activeElement?.getAttribute("aria-label")).toBe("2028-01-31");
  fireEvent.click(document.activeElement!);
  fireEvent.click(screen.getByRole("combobox", { name: "Minute" }));
  fireEvent.click(screen.getByRole("option", { name: "23" }));
  click("Set reminder");
  expect(save).not.toHaveBeenCalled();
  click("OK");
  expect(save.mock.calls[0][0].data.reminder).toBe("2028-01-31T23:23");
});

import { changeDay, normalizeGoal, habitDue, type Item } from "./model";
import { stats } from "./Habits";
import { Reminder } from "./Reminder";

import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { HabitFields } from "./HabitFields";
import type { Draft } from "./model";
import { gregorianCalendar } from "./calendar";
const { longDate } = gregorianCalendar;

function setup() {
  const change = vi.fn();
  function Form() {
    const [value, set] = useState<Draft>({
      kind: "habit",
      title: "Read",
      date: "2024-01-01",
      data: { days: ["2024-01-08"], progress: { "2024-01-03": 1 } },
    });
    return (
      <form>
        <HabitFields
          value={value}
          onChange={(next) => {
            change(next);
            set(next);
          }}
        />
      </form>
    );
  }
  render(<Form />);
  return () => change.mock.lastCall?.[0] as Draft;
}
function pick(label: string, name: string) {
  fireEvent.click(screen.getByRole("combobox", { name: label }));
  fireEvent.click(screen.getByRole("option", { name }));
}
function fill(label: string, value: string) {
  const input = screen.getByLabelText<HTMLInputElement>(label);
  fireEvent.change(input, { target: { value } });
  return input.checkValidity();
}

it("saves an emoji from the expanded habit picker", () => {
  const current = setup();
  pick("Habit icon", "Meal prep");
  expect(current().data.icon).toBe("🍲");
});

it("edits a habit without selecting the title or overwriting check-ins", () => {
  const current = setup();
  expect(document.activeElement).not.toBe(screen.getByLabelText("Title"));
  fill("Title", "Read fiction");
  pick("Habit icon", "Read");
  fireEvent.click(screen.getByLabelText("Start date"));
  expect(
    screen.getByLabelText<HTMLButtonElement>(longDate("2024-01-04")).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByLabelText(longDate("2024-01-02")));
  expect(fill("Check-ins per day", "")).toBe(false);
  expect(fill("Check-ins per day", "100")).toBe(false);
  expect(fill("Check-ins per day", "3")).toBe(true);
  fireEvent.click(
    screen.getByLabelText("In-app reminder (optional)", { selector: "button" }),
  );
  fireEvent.click(screen.getByText(":30"));
  fireEvent.click(screen.getByText("Set time"));
  expect(current()).toMatchObject({
    date: "2024-01-02",
    title: "Read fiction",
    data: {
      goal: 3,
      icon: "📖",
      habitReminder: "09:30",
      days: ["2024-01-08"],
      progress: { "2024-01-03": 1 },
    },
  });
  fireEvent.click(
    screen.getByLabelText("In-app reminder (optional)", { selector: "button" }),
  );
  fireEvent.click(screen.getByText("Clear"));
  expect(current().data.habitReminder).toBeUndefined();
});
it("starts weekly on the start weekday and keeps at least one day selected", () => {
  const current = setup();
  pick("Frequency", "Weekly");
  const mon = screen.getByRole<HTMLButtonElement>("button", { name: "Mon" });
  expect(mon.disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Sun" }));
  expect(current().data.weekdays).toEqual([1, 0]);
  fill("Check-ins per day", "2");
  expect(screen.getByText(/4 per week/)).toBeTruthy();
  fireEvent.click(mon);
  expect(current().data.weekdays).toEqual([0]);
  pick("Frequency", "Daily");
  expect(current().data.weekdays).toBeUndefined();
  expect(current().data.frequency).toBe("daily");
});

it("counts only complete days and skips rest days in streaks", () => {
  const h: Item = {
    id: 1,
    kind: "habit",
    title: "Run",
    date: "2026-12-07",
    data: {
      goal: 2,
      days: ["2026-12-07"],
      frequency: "weekly",
      weekdays: [1, 3],
    },
  };
  const d = "2026-12-09";
  expect(changeDay(h, "2026-12-08")).toBe(h);
  const partial = changeDay(h, d);
  expect(partial.data.progress?.[d]).toBe(1);
  expect(normalizeGoal({ ...partial.data, goal: 1 }).days).toContain(d);
  const full = changeDay(partial, d);
  expect(changeDay(full, d, -1)).toEqual(partial);
  expect(stats(full, "2026-12-01", "2026-12-12")).toMatchObject({
    streak: 2,
    eligible: 2,
    total: 2,
  });
  expect(stats(full, "2026-12-01", "2026-12-15").streak).toBe(0);
});
it("offers Daily and Weekly only", () => {
  setup();
  fireEvent.click(screen.getByRole("combobox", { name: "Frequency" }));
  expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
    "Daily",
    "Weekly",
  ]);
});
it("treats an old interval habit as daily and reminds until the goal is met", () => {
  const h: Item = {
    id: 1,
    kind: "habit",
    title: "Read",
    date: "2026-12-07",
    data: {
      goal: 2,
      days: [],
      habitReminder: "00:00",
      ...({ frequency: "interval", interval: 3 } as object),
    },
  };
  const today = "2026-12-10";
  expect(habitDue(h, "2026-12-09")).toBe(true);
  const props = { put: vi.fn(), edit: vi.fn(), today };
  const partial = changeDay(h, today);
  const v = render(<Reminder {...props} items={[partial]} />);
  expect(v.container.textContent).toContain("Read");
  v.rerender(<Reminder {...props} items={[changeDay(partial, today)]} />);
  expect(v.container.textContent).not.toContain("Read");
});

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Tasks } from "./Tasks";
import { CalendarProvider } from "./CalendarContext";
import { shift, type Item, type Props } from "./model";

const today = "2026-12-17";
const put = vi.fn(async (x) => x);
const task = (id: number, title: string, list: string, done?: string) =>
  ({
    id,
    kind: "task",
    title,
    date: today,
    data: { list, ...(done ? { done: true, completedOn: done } : {}) },
  }) as Item;
const items = [
  task(1, "Open one", "Work"),
  task(2, "Old", "Work", shift(today, -3)),
  task(3, "Recent", "Work", shift(today, -1)),
  task(4, "Other done", "Home", shift(today, -2)),
];
const show = (list?: string, system: "gregorian" | "shamsi" = "gregorian") =>
  render(
    <CalendarProvider system={system}>
      <Tasks
        {...({ today, items, put, edit: vi.fn() } as Props)}
        page="Tasks"
        list={list}
        help={vi.fn()}
      />
    </CalendarProvider>,
  );
const heading = () => screen.getByRole("button", { name: /Completed/ });
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 17, 12));
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.clearAllMocks();
});

it("lists completed tasks newest first with their completion date", () => {
  show("Work");
  const rows = [...document.querySelectorAll(".taskRow[data-done]")];
  expect(rows.map((r) => r.querySelector(".taskName")?.textContent)).toEqual([
    expect.stringContaining("Recent"),
    expect.stringContaining("Old"),
  ]);
  expect(within(rows[0] as HTMLElement).getByText("Yesterday")).toBeTruthy();
});

it("starts expanded and remembers a collapse per page and list", () => {
  const first = show("Work");
  expect(heading().getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(heading());
  expect(localStorage.getItem("tempo.completed.Tasks.Work")).toBe("closed");
  first.unmount();
  show("Work");
  expect(heading().getAttribute("aria-expanded")).toBe("false");
  cleanup();
  show("Home");
  expect(heading().getAttribute("aria-expanded")).toBe("true");
});

it("breaks completion ties by id and sorts undated completions last without a date", () => {
  const extra = [
    task(5, "Tie low", "Work", shift(today, -1)),
    task(6, "Undated", "Work", shift(today, -5)),
  ];
  delete extra[1].data.completedOn;
  render(
    <CalendarProvider system="gregorian">
      <Tasks
        {...({
          today,
          items: [...items, ...extra],
          put,
          edit: vi.fn(),
        } as Props)}
        page="Tasks"
        list="Work"
        help={vi.fn()}
      />
    </CalendarProvider>,
  );
  const rows = [...document.querySelectorAll(".taskRow[data-done]")];
  expect(rows.map((r) => r.querySelector(".taskName")?.textContent)).toEqual([
    expect.stringContaining("Tie low"),
    expect.stringContaining("Recent"),
    expect.stringContaining("Old"),
    expect.stringContaining("Undated"),
  ]);
  expect(rows[3].querySelector(".doneDate")).toBeNull();
});

it("unticking a completed task reopens it", () => {
  show("Work");
  fireEvent.click(screen.getByLabelText("Mark Recent not done"));
  expect(put).toHaveBeenCalledWith(
    expect.objectContaining({
      id: 3,
      data: expect.objectContaining({ done: false }),
    }),
  );
});

it("labels the completion date in the Shamsi calendar", () => {
  show("Home", "shamsi");
  expect(document.querySelector(".doneDate")?.textContent).toMatch(/Azar/);
});

it("never styles a completed row as overdue", () => {
  const late = task(7, "Late", "Work", shift(today, -1));
  late.date = shift(today, -4);
  late.data.due = shift(today, -2);
  render(
    <CalendarProvider system="gregorian">
      <Tasks
        {...({ today, items: [late], put, edit: vi.fn() } as Props)}
        page="Tasks"
        list="Work"
        help={vi.fn()}
      />
    </CalendarProvider>,
  );
  const row = document.querySelector(".taskRow[data-done]")!;
  expect(row.querySelector(".meta")?.textContent).toContain("Due");
  expect(row.querySelector(".red")).toBeNull();
});

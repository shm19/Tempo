import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Habits, schedule } from "./Habits";
import { withAutomaticHabits } from "./automaticHabits";
import { changeDay, type Draft, type Item } from "./model";

const today = "2026-12-14";
const put = vi.fn(async (x: Item | Draft) => ({ id: 1, ...x }) as Item);
const guitar: Item = {
  id: 20,
  version: 1,
  kind: "habit",
  title: "Play guitar",
  date: "2026-12-01",
  data: { days: ["2026-12-13"] },
};
const water: Item = {
  id: 21,
  version: 1,
  kind: "habit",
  title: "Drink water",
  date: "2026-12-01",
  data: {
    days: ["2026-12-12"],
    goal: 8,
    progress: { [today]: 3 },
  },
};
const walk: Item = {
  id: 22,
  version: 1,
  kind: "habit",
  title: "Take a walk",
  date: "2026-12-01",
  data: { days: [], frequency: "weekly", weekdays: [1] },
};
const view = (items: Item[] = [guitar, water, walk]) =>
  render(
    <Habits
      items={items}
      today={today}
      put={put}
      edit={vi.fn()}
      help={vi.fn()}
    />,
  );
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("puts every habit on one grid row with a cell per day and a streak", () => {
  const v = view();
  const rows = v.container.querySelectorAll(".hbTable > .hbRow");
  expect(rows).toHaveLength(3);
  expect(rows[0].querySelectorAll(".hbCheck")).toHaveLength(14);
  expect(rows[0].lastElementChild?.textContent).toBe("1 day");
  expect(screen.getByText("Daily · 8 a day")).toBeTruthy();
  expect(
    screen.getByLabelText("Play guitar, Sun, Dec 13, checked in").className,
  ).toContain("on");
  expect(
    screen.getByLabelText("Play guitar, Sat, Dec 12, missed").className,
  ).toContain("miss");
  expect(
    screen.getByLabelText("Drink water, Mon, Dec 14, 3 of 8").textContent,
  ).toBe("3");
});

it("marks weekly off days as disabled dashed cells and due days as open", () => {
  view();
  const off = screen.getByLabelText<HTMLButtonElement>(
    "Take a walk, Sun, Dec 13, off day",
  );
  expect(off.disabled).toBe(true);
  expect(off.className).toContain("off");
  const due = screen.getByLabelText<HTMLButtonElement>(
    "Take a walk, Mon, Dec 14, not checked in",
  );
  expect(due.disabled).toBe(false);
  fireEvent.click(off);
  expect(put).not.toHaveBeenCalled();
});

it("keeps weekdays in the detail pane and leaves the row label compact", () => {
  const multi: Item = {
    ...walk,
    data: { ...walk.data, weekdays: [1, 3, 5] },
  };
  view([multi]);
  expect(schedule(multi)).toBe("Weekly");
  expect(screen.queryByText(/Weekly · Mon/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Take a walk.*Weekly/ }));
  expect(screen.getByText(/Weekly · Mon, Wed, Fri/)).toBeTruthy();
});

it("checks in from any day cell", () => {
  view();
  fireEvent.click(screen.getByLabelText("Play guitar, Thu, Dec 10, missed"));
  expect(put).toHaveBeenCalledWith(changeDay(guitar, "2026-12-10"));
});

it("adds one per tap to a counted habit and never resets a full day", () => {
  view();
  fireEvent.click(screen.getByLabelText("Drink water, Mon, Dec 14, 3 of 8"));
  expect(put).toHaveBeenLastCalledWith(changeDay(water, today));
  put.mockClear();
  fireEvent.click(screen.getByLabelText("Drink water, Sat, Dec 12, 8 of 8"));
  expect(put).not.toHaveBeenCalled();
});

it("removes one check-in of a counted day with the minus control or a right-click", () => {
  view();
  fireEvent.click(
    screen.getByLabelText("Remove one check-in, Drink water, Sat, Dec 12"),
  );
  expect(put).toHaveBeenLastCalledWith(changeDay(water, "2026-12-12", -1));
  fireEvent.contextMenu(
    screen.getByLabelText("Drink water, Mon, Dec 14, 3 of 8"),
  );
  expect(put).toHaveBeenLastCalledWith(changeDay(water, today, -1));
  expect(
    screen.queryByLabelText("Remove one check-in, Drink water, Sun, Dec 13"),
  ).toBeNull();
});

it("opens a habit's history beside a narrower grid and closes it with Close or Escape", () => {
  const v = view();
  const name = screen.getByText("Play guitar").closest("button")!;
  fireEvent.click(name);
  expect(
    screen.getByRole("complementary", { name: "Habit details" }),
  ).toBeTruthy();
  expect(v.container.querySelector(".hbRow.hbActive")?.textContent).toContain(
    "Play guitar",
  );
  expect(v.container.querySelectorAll(".hbWeek button")).toHaveLength(7);
  fireEvent.click(screen.getByLabelText("Close habit"));
  expect(screen.queryByLabelText("Habit details")).toBeNull();
  expect(document.activeElement).toBe(name);
  expect(v.container.querySelectorAll(".hbWeek button")).toHaveLength(14);
  fireEvent.click(name);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByLabelText("Habit details")).toBeNull();
  expect(document.activeElement).toBe(name);
});

it("leaves the history open when Escape belongs to an open dialog", () => {
  view();
  fireEvent.click(screen.getByText("Play guitar"));
  const dialog = document.body.appendChild(document.createElement("dialog"));
  dialog.setAttribute("open", "");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.getByLabelText("Habit details")).toBeTruthy();
  dialog.remove();
});

it("picks the day from inside the history for counted check-ins", () => {
  view();
  fireEvent.click(screen.getByText("Drink water"));
  const days = screen.getByRole("group", { name: "Pick a day" });
  fireEvent.click(days.querySelector('[aria-label^="Sat, Dec 12"]')!);
  fireEvent.click(screen.getByLabelText("Remove one check-in for Drink water"));
  expect(put).toHaveBeenLastCalledWith(changeDay(water, "2026-12-12", -1));
});

it("saves an automatic habit check-in without the derived dates", () => {
  const journal: Item = {
    id: 30,
    version: 1,
    kind: "habit",
    title: "Daily journal",
    date: "2026-12-01",
    data: { automation: "journal", days: [] },
  };
  const entry: Item = {
    id: 31,
    version: 1,
    kind: "journal",
    title: "Entry",
    date: "2026-12-13",
    data: { body: "x" },
  };
  view(withAutomaticHabits([journal, entry], today));
  fireEvent.click(
    screen.getByLabelText("Daily journal, Sun, Dec 13, checked in"),
  );
  const saved = put.mock.calls.at(-1)?.[0] as Item;
  expect(saved.data).not.toHaveProperty("automaticDates");
  expect(saved.data.automaticExcluded).toEqual(["2026-12-13"]);
  fireEvent.click(screen.getByLabelText(/Daily journal, Mon, Dec 14/));
  const next = put.mock.calls.at(-1)?.[0] as Item;
  expect(next.data).not.toHaveProperty("automaticDates");
  expect(next.data.days).toEqual(["2026-12-14"]);
});

it("lists automatic habits under their own label after manual habits", () => {
  const journal: Item = {
    id: 30,
    version: 1,
    kind: "habit",
    title: "Daily journal",
    date: "2026-12-01",
    data: { automation: "journal", days: [] },
  };
  view([journal, guitar]);
  const label = screen.getByText("Updated automatically");
  const names = Array.from(
    document.querySelectorAll(".hbName > span:last-child, .hbGroup"),
  ).map((n) => n.firstChild?.textContent);
  expect(names).toEqual([
    "Play guitar",
    "Updated automatically",
    "Daily journal",
  ]);
  expect(label).toBeTruthy();
});

it("shows no automatic label without automatic habits", () => {
  view();
  expect(screen.queryByText("Updated automatically")).toBeNull();
});

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Daily } from "./Personal";
import { Tasks } from "./Tasks";
import { App } from "./main";
import type { Draft, Item } from "./model";

const today = "2026-12-14";
const item = (
  id: number,
  kind: Item["kind"],
  title: string,
  date: string,
  data: Item["data"] = {},
): Item => ({ id, version: 1, kind, title, date, data });
const put = vi.fn(async (x: Draft | Item) => x as Item);
const go = vi.fn();
const edit = vi.fn();
const help = vi.fn();
const view = (items: Item[]) =>
  render(
    <Daily
      items={items}
      today={today}
      go={go}
      put={put}
      edit={edit}
      help={help}
      telegram={false}
    />,
  );

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 14, 12, 0));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

it("Habits card shows habits due today, ticks them and counts steps", () => {
  view([
    item(1, "habit", "Meditate", "2026-12-01", { days: [] }),
    item(2, "habit", "Drink water", "2026-12-01", { days: [], goal: 3 }),
    item(3, "habit", "Future", "2027-01-01", { days: [] }),
  ]);
  const card = within(screen.getByRole("region", { name: "Habits" }));
  expect(card.getByText("0 of 2")).toBeTruthy();
  expect(card.queryByText("Future")).toBeNull();
  expect(card.getByText("0/3")).toBeTruthy();
  fireEvent.click(card.getByRole("button", { name: "Meditate" }));
  expect(put.mock.calls[0][0].data.days).toEqual([today]);
  expect(put.mock.calls[0]).toHaveLength(1);
  fireEvent.click(card.getByRole("button", { name: "Drink water, add one" }));
  expect(put.mock.calls[1][0].data.progress).toEqual({ [today]: 1 });
  fireEvent.click(card.getByRole("button", { name: "Open Habits" }));
  expect(go).toHaveBeenCalledWith("Habits");
});

it("Habits card says so when nothing is due", () => {
  view([]);
  expect(screen.getByText("No habits due today.")).toBeTruthy();
});

it("Focus card shows today's minutes and Start opens Focus with a session running", () => {
  view([
    item(1, "focus", "Deep work", today, { minutes: 50 }),
    item(2, "focus", "Old", "2026-12-01", { minutes: 90 }),
  ]);
  const card = within(screen.getByRole("region", { name: "Focus" }));
  expect(card.getByText("50m")).toBeTruthy();
  expect(card.getByText("Last: Deep work")).toBeTruthy();
  fireEvent.click(card.getByRole("button", { name: "Start" }));
  const stored = JSON.parse(localStorage.getItem("tempo.timer.v1") ?? "null");
  expect(stored.session).toMatchObject({ phase: "focus", duration: 1500000 });
  expect(stored.session.since).not.toBeNull();
  expect(go).toHaveBeenCalledWith("Focus");
});

it("Focus card swaps the total for the clock while a session runs", () => {
  const now = Date.now();
  localStorage.setItem(
    "tempo.timer.v1",
    JSON.stringify({
      session: {
        phase: "focus",
        duration: 1500000,
        remaining: 1500000,
        start: now,
        since: now,
      },
      other: null,
    }),
  );
  view([item(1, "focus", "Deep work", today, { minutes: 50 })]);
  const card = within(screen.getByRole("region", { name: "Focus" }));
  expect(card.getByRole("timer")).toBeTruthy();
  expect(card.queryByRole("button", { name: "Start" })).toBeNull();
  fireEvent.click(card.getByRole("button", { name: "Open timer" }));
  expect(go).toHaveBeenCalledWith("Focus");
});

it("Journal card prompts to write, then shows the written entry", () => {
  const first = view([]);
  fireEvent.click(screen.getByRole("button", { name: "Write today’s entry" }));
  expect(edit).toHaveBeenCalledWith(
    expect.objectContaining({ kind: "journal", date: today }),
  );
  first.unmount();
  view([
    item(5, "journal", "Journal", today, { body: "Long calm walk", mood: 4 }),
  ]);
  const card = within(screen.getByRole("region", { name: "Journal" }));
  expect(card.getByText("Written")).toBeTruthy();
  expect(card.getByText(/3 words/)).toBeTruthy();
  expect(card.getByText("Long calm walk")).toBeTruthy();
  expect(card.queryByRole("button", { name: /Write today/ })).toBeNull();
  fireEvent.click(card.getByRole("button", { name: "Open Journal" }));
  expect(go).toHaveBeenCalledWith("Journal");
});

it("Spending card: quiet line marks no spend and undoes it", async () => {
  const first = view([]);
  const card = () =>
    within(screen.getByRole("region", { name: "Spending today" }));
  expect(card().getByText("Nothing added for today")).toBeTruthy();
  fireEvent.click(card().getByRole("button", { name: "No spend today" }));
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].kind).toBe("settings");
  expect(put.mock.calls[0][0].data.noSpendDays).toEqual([today]);
  first.unmount();
  const marked = item(9, "settings", "", today, {
    reminder: "",
    noSpendDays: [today],
  });
  view([marked]);
  expect(card().getByText("No spend today")).toBeTruthy();
  fireEvent.click(card().getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(put.mock.calls[1][0].data.noSpendDays).toEqual([]);
});

it("Spending card shows today's total instead of the quiet line", () => {
  view([
    item(1, "expense", "Groceries", today, { amount: 4460, category: "Other" }),
    item(2, "expense", "Tea", today, { amount: 540, category: "Other" }),
    item(3, "expense", "Old", "2026-12-01", {
      amount: 9999,
      category: "Other",
    }),
  ]);
  const card = within(screen.getByRole("region", { name: "Spending today" }));
  expect(card.getByText("50")).toBeTruthy();
  expect(card.getByText("Groceries")).toBeTruthy();
  expect(card.getByText("44.60")).toBeTruthy();
  expect(card.getByText("Tea")).toBeTruthy();
  expect(card.queryByText("Old")).toBeNull();
  expect(card.getByText(/2 expenses/)).toBeTruthy();
  expect(card.queryByText("Nothing added for today")).toBeNull();
  fireEvent.click(card.getByRole("button", { name: "Open Spending today" }));
  expect(go).toHaveBeenCalledWith("Expenses");
});

const task = (
  id: number,
  title: string,
  date: string,
  data: Item["data"] = {},
) => item(id, "task", title, date, { list: "Work", done: false, ...data });
const tasks = (items: Item[]) =>
  render(
    <Tasks
      items={items}
      today={today}
      put={put}
      edit={edit}
      help={help}
      go={go}
      page="Today"
    />,
  );

it("Tasks card groups Overdue, pinned, each list and a collapsed Done today", () => {
  tasks([
    task(1, "Late one", "2026-12-12", { pinned: true }),
    task(2, "Plain", today),
    task(3, "Morning", today, { time: "08:00" }),
    task(4, "Finished", today, { done: true, completedOn: today }),
    task(5, "Tomorrow task", "2026-12-15"),
    task(6, "No list", today, { list: undefined }),
    task(7, "Kept on top", today, { pinned: true }),
  ]);
  expect(screen.getByRole("heading", { name: "Tasks" })).toBeTruthy();
  const groups = [...document.querySelectorAll(".taskGroup")].map((g) => [
    g.querySelector(".groupLabel")?.textContent,
    ...[
      ...g.querySelectorAll(
        ".taskName .completed, .taskName > span:first-child",
      ),
    ].map((n) => n.textContent),
  ]);
  expect(groups).toEqual([
    ["Overdue1", "Late one"],
    ["Pinned1", "Kept on top"],
    ["Inbox1", "No list"],
    ["Work2", "Morning", "Plain"],
    ["Done today1"],
  ]);
  expect(screen.queryByText("Tomorrow task")).toBeNull();
  expect(screen.queryByText("Finished")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Done today/ }));
  expect(screen.getByText("Finished")).toBeTruthy();
});

it("Tasks card ticks in place, adds dated today and opens Tasks", async () => {
  tasks([task(1, "Tick me", today)]);
  fireEvent.click(screen.getByRole("checkbox", { name: /Tick me/ }));
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ done: true }),
      }),
    ),
  );
  expect(screen.getByLabelText("Add task")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Open Tasks" }));
  expect(go).toHaveBeenCalledWith("Tasks");
  fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
  const due = within(screen.getByRole("radiogroup", { name: "Due" }));
  expect(
    due.getAllByRole("radio").map((r) => r.parentElement?.textContent),
  ).toEqual(["Any", "Overdue", "Today"]);
});

it("Today page has no Add today label, spending page, banner or habit strip", async () => {
  vi.useRealTimers();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (path: string) =>
        new Response(
          JSON.stringify(path.endsWith("items") ? [] : { telegram: false }),
        ),
    ),
  );
  vi.stubGlobal("scrollTo", vi.fn());
  render(<App />);
  await screen.findByRole("button", { name: "Collapse sidebar" });
  expect(screen.queryByText(/Add today/)).toBeNull();
  expect(screen.queryByText(/log/i)).toBeNull();
  expect(screen.queryByText(/isn.t added yet/)).toBeNull();
  expect(screen.getByRole("region", { name: "Tasks" })).toBeTruthy();
  expect(screen.getByRole("region", { name: "Habits" })).toBeTruthy();
  expect(screen.getByRole("region", { name: "Spending today" })).toBeTruthy();
  vi.unstubAllGlobals();
});

it("Spending total includes Buying list payments made today", () => {
  const order = item(7, "purchase", "Soap", today, {
    category: "Home",
    payments: [{ date: today, qty: 2, unit: 500 }],
  } as unknown as Item["data"]);
  view([order]);
  const card = within(screen.getByRole("region", { name: "Spending today" }));
  expect(card.getAllByText("10").length).toBeGreaterThan(0);
  expect(card.getByText("Soap")).toBeTruthy();
});

it("Start is hidden while a session is paused", () => {
  localStorage.setItem(
    "tempo.timer.v1",
    JSON.stringify({
      session: {
        phase: "focus",
        duration: 1500000,
        remaining: 600000,
        start: Date.now() - 900000,
        since: null,
      },
      other: null,
    }),
  );
  view([]);
  const card = within(screen.getByRole("region", { name: "Focus" }));
  expect(card.queryByRole("button", { name: "Start" })).toBeNull();
  expect(card.getByText("Paused")).toBeTruthy();
});

it("counts a task overdue by its deadline even when its date is in the future", () => {
  tasks([task(1, "Deadline passed", "2026-12-20", { due: "2026-12-13" })]);
  const group = screen.getByRole("button", { name: /^Overdue/ });
  expect(group).toBeTruthy();
  expect(screen.getByText("Deadline passed")).toBeTruthy();
});

it("completing a repeating task sends it done with its repeat intact", async () => {
  tasks([task(1, "Rent", today, { repeat: "monthly" })]);
  fireEvent.click(screen.getByRole("checkbox", { name: /Rent/ }));
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].data).toMatchObject({
    done: true,
    repeat: "monthly",
  });
});

it("shows All done for today with the finished count and a Tomorrow button", () => {
  const openTomorrow = vi.fn();
  render(
    <Tasks
      items={[
        task(1, "Finished", today, { done: true, completedOn: today }),
        task(2, "Fell back", today, { done: true }),
        task(3, "Next", "2026-12-15"),
        task(4, "Next too", "2026-12-15"),
      ]}
      today={today}
      put={put}
      edit={edit}
      help={help}
      go={go}
      page="Today"
      openTomorrow={openTomorrow}
    />,
  );
  expect(screen.getByText("All done for today")).toBeTruthy();
  expect(screen.getByText("2 tasks finished.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Tomorrow has 2 tasks" }));
  expect(openTomorrow).toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /^Done today/ }));
  expect(screen.getByText("Finished")).toBeTruthy();
  expect(screen.getByText("Fell back")).toBeTruthy();
});

it("keeps the owner's Manual order on Today and times first by default", () => {
  const list = [
    task(1, "Plain", today, { position: "1" }),
    task(2, "Late hour", today, { time: "17:00", position: "2" }),
    task(3, "Early", today, { time: "08:00", position: "3" }),
  ];
  const first = tasks(list);
  const order = () =>
    screen.getAllByText(/^(Plain|Late hour|Early)$/).map((n) => n.textContent);
  expect(order()).toEqual(["Early", "Late hour", "Plain"]);
  first.unmount();
  localStorage.setItem(
    "tempo-task-filter:Today",
    JSON.stringify({ lists: [], prio: "", due: "", sort: "manual" }),
  );
  tasks(list);
  expect(order()).toEqual(["Plain", "Late hour", "Early"]);
});

const real = () => {
  const day = new Date();
  const key = (d: Date) =>
    [d.getFullYear(), d.getMonth() + 1, d.getDate()]
      .map((n) => String(n).padStart(2, "0"))
      .join("-");
  const next = new Date(day);
  next.setDate(day.getDate() + 1);
  return { now: key(day), next: key(next) };
};
async function openApp(smartLists?: unknown[]) {
  vi.useRealTimers();
  const { now, next } = real();
  const rows: Item[] = [
    item(1, "task", "Done one", now, {
      list: "Inbox",
      done: true,
      completedOn: now,
    }),
    item(2, "task", "Tomorrow one", next, { list: "Inbox", done: false }),
    item(3, "settings", "", now, {
      reminder: "",
      ...(smartLists ? ({ smartLists } as Item["data"]) : {}),
    }),
  ];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (path: string) =>
        new Response(
          JSON.stringify(path.endsWith("items") ? rows : { telegram: false }),
        ),
    ),
  );
  vi.stubGlobal("scrollTo", vi.fn());
  render(<App />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Tomorrow has 1 task" }),
  );
}

it("Tomorrow has N opens the Tomorrow smart list", async () => {
  await openApp();
  expect(
    (await screen.findAllByRole("heading", { name: "Tomorrow" })).length,
  ).toBeGreaterThan(0);
  vi.unstubAllGlobals();
});

it("Tomorrow has N opens Tasks filtered by Due tomorrow when the list was deleted", async () => {
  await openApp([]);
  expect(await screen.findByText("Due tomorrow")).toBeTruthy();
  vi.unstubAllGlobals();
});

it("overdue rows show their list name and the priority word after the title", () => {
  tasks([task(1, "Ship it", "2026-12-12", { list: "Home", priority: 3 })]);
  const meta = document.querySelector(".taskRow .meta")!;
  expect(meta.querySelector(".listTag")?.textContent).toBe("Home");
  const chip = meta.previousElementSibling!;
  expect(chip.textContent).toBe("High");
  expect(chip.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe(
    "High priority",
  );
  expect(chip.previousElementSibling?.textContent).toBe("Ship it");
});

it("counted habits show their count inside the tap button", () => {
  view([item(1, "habit", "Water", "2026-12-01", { days: [], goal: 8 })]);
  const button = screen.getByRole("button", { name: "Water, add one" });
  expect(button.textContent).toBe("0/8");
});

it("closing the task pane returns focus to its row and reopening clears a ghost", async () => {
  await openApp();
  const name = await screen.findByRole("button", { name: /Tomorrow one/ });
  fireEvent.click(name);
  fireEvent.click(await screen.findByLabelText("Close editor"));
  await waitFor(() => expect(document.querySelector(".taskPane")).toBeNull());
  expect(document.activeElement).toBe(name);
  const ghost = document.createElement("aside");
  ghost.className = "paneGhost";
  document.body.append(ghost);
  fireEvent.click(name);
  await screen.findByLabelText("Close editor");
  expect(document.querySelector(".paneGhost")).toBeNull();
});

import { monthRowCapacity } from "./calendarLayout";
import { Confirmations } from "./Feedback";
import { afterEach, expect, it, vi } from "vitest";
import {
  render,
  screen,
  act,
  fireEvent,
  cleanup,
  within,
} from "@testing-library/react";
import { Calendar, Focus, Insights, summarize } from "./Planner";
import type { Item, Props } from "./model";
import { gregorianCalendar } from "./calendar";
const { longDate } = gregorianCalendar;
const today = "2026-12-14";
const task: Item = {
  date: today,
  title: "Rehearse",
  id: 7,
  kind: "task",
  data: { list: "Hobbies", minutes: 25 },
};
const example: Item[] = [
  task,
  {
    ...task,
    kind: "focus",
    id: 8,
    title: "Practice",
    data: { minutes: 12, time: "10:45" },
  },
  {
    ...task,
    kind: "activity",
    id: 9,
    title: "Walk",
    data: { minutes: 30, time: "09:00" },
  },
  { ...task, kind: "habit", id: 10, data: { days: [today] } },
  { ...task, kind: "journal", id: 11, data: { mood: 3 } },
];
const props = (): Props => ({
  today,
  items: example,
  put: vi.fn(async (x) => ({ ...x, id: 99 })),
  edit: vi.fn(),
});
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
});
it("schedules new tasks with a selected date and time", () => {
  const p = props();
  render(<Calendar {...p} />);
  click("New task 2026-12-15 08:00");
  expect(p.edit).toHaveBeenCalledWith(
    expect.objectContaining({
      date: "2026-12-15",
      data: { time: "08:00", done: false, list: "Inbox" },
    }),
  );
  click("Month");
  click("Open " + longDate("2026-12-14"));
  expect(screen.getByText("Practice")).toBeTruthy();
  click("Next period");
  expect(screen.queryByText("Practice")).toBeNull();
});
it("preserves task fields when dragging unscheduled tasks into a time slot", () => {
  const p = props();
  render(<Calendar {...p} />);
  fireEvent.dragStart(screen.getByText("Rehearse"), {
    dataTransfer: { setData: vi.fn() },
  });
  fireEvent.drop(screen.getByLabelText("New task 2026-12-15 15:00"));
  expect(p.put).toHaveBeenCalledWith({
    ...task,
    date: "2026-12-15",
    data: { ...task.data, time: "15:00" },
  });
});
it("moves a relative reminder across midnight while preserving the task version and deadline", () => {
  const p = props();
  const early = {
    ...task,
    version: 4,
    data: {
      ...task.data,
      time: "00:10",
      lead: 20,
      reminder: "2026-12-13T23:50",
      due: "2026-12-19",
    },
  };
  render(<Calendar {...p} items={[early]} />);
  click("Month");
  fireEvent.dragStart(screen.getByText("Rehearse"), {
    dataTransfer: { setData: vi.fn() },
  });
  fireEvent.drop(screen.getByLabelText("Open " + longDate("2026-12-17")));
  expect(p.put).toHaveBeenCalledWith({
    ...early,
    date: "2026-12-17",
    data: { ...early.data, reminder: "2026-12-16T23:50" },
  });
});
it("leaves a fixed reminder alone when changing the time", () => {
  const p = props();
  const fixed = {
    ...task,
    version: 9,
    data: { ...task.data, time: "09:00", reminder: "2026-12-13T21:00" },
  };
  render(<Calendar {...p} items={[fixed]} />);
  click("Day");
  fireEvent.dragStart(screen.getByText("Rehearse"), {
    dataTransfer: { setData: vi.fn() },
  });
  fireEvent.drop(screen.getByLabelText("New task 2026-12-14 10:00"));
  expect(p.put).toHaveBeenCalledWith({
    ...fixed,
    data: { ...fixed.data, time: "10:00" },
  });
});
it("navigates month boundaries without skipping a short month", () => {
  render(<Calendar {...props()} today="2028-01-31" />);
  click("Month");
  click("Next period");
  const title = () => document.querySelector(".calHeading");
  expect(title()?.textContent).toBe("February 2028");
  expect(title()?.querySelector("em")?.textContent).toBe("2028");
  click("Open " + longDate("2028-02-29"));
  expect(title()?.textContent).toBe("Tuesday, Feb 29, 2028");
});
it("resumes from storage, excludes pauses and saves actual whole minutes once", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 14, 12, 0));
  const p = props();
  const view = render(<Focus {...p} focusId={7} />);
  click("Start");
  act(() => vi.advanceTimersByTime(30000));
  click("Pause");
  view.unmount();
  act(() => vi.advanceTimersByTime(420000));
  render(<Focus {...p} />);
  expect(screen.getByRole("timer").textContent).toBe("24:30");
  click("Continue");
  act(() => vi.advanceTimersByTime(36000));
  await act(async () => {
    click("Finish");
  });
  expect(p.put).toHaveBeenCalledTimes(1);
  expect(p.put).toHaveBeenCalledWith({
    title: "Rehearse",
    date: today,
    kind: "focus",
    data: { minutes: 1, list: "Hobbies", taskId: 7, time: "12:00" },
  });
  expect(localStorage.length).toBe(0);
});
it("keeps completed timer data when the request fails", async () => {
  vi.useFakeTimers();
  const p = props();
  p.put = vi.fn().mockRejectedValue(new Error("Offline"));
  render(<Focus {...p} />);
  click("Edit focus and rest durations");
  fireEvent.change(screen.getByLabelText("Focus minutes"), {
    target: { value: "1" },
  });
  click("OK");
  click("Start");
  act(() => vi.advanceTimersByTime(100000));
  await act(async () => {
    click("Finish");
  });
  expect(screen.getByRole("alert").textContent).toContain("paused");
  expect(localStorage.getItem("tempo.timer.v1")).toBeTruthy();
  expect(p.put).toHaveBeenCalledWith(
    expect.objectContaining({ data: expect.objectContaining({ minutes: 1 }) }),
  );
});
it("tracks planned and focus minutes and counts only active habit days", () => {
  const report = summarize(
    [...example, { ...task, id: 20, date: "2026-12-07" }],
    today,
  );
  expect(report).toMatchObject({
    tasks: 1,
    done: 0,
    focus: 12,
    total: 1,
  });
  expect(report.days.at(-1)).toMatchObject({ mood: 3, focus: 12, planned: 25 });
  const page = render(<Insights {...props()} />);
  expect(
    screen.getByRole("button", { name: "Dec 14 · 12m focus" }).textContent,
  ).toContain("12m");
  expect(page.container.querySelector(".pl-stats")).toBeNull();
  expect(screen.queryByText(/%/)).toBeNull();
  expect(screen.queryByText("Plan vs actual")).toBeNull();
  expect(screen.queryByText(/Activity/)).toBeNull();
  click("Earlier week");
  expect(screen.getByRole("button", { name: "Dec 7 · 0m focus" })).toBeTruthy();
  page.unmount();
  const view = render(<Calendar {...props()} />);
  click("Day");
  expect(screen.queryByText("Walk")).toBeNull();
  click("Week");
  expect(screen.queryByText("Walk")).toBeNull();
  view.unmount();
});
it("resets the monthly anchor when moving to another day", () => {
  const p = props();
  const item: Item = {
    ...task,
    data: { ...task.data, repeat: "monthly", monthDay: 31 },
  };
  render(<Calendar {...p} items={[item]} />);
  click("Month");
  fireEvent.dragStart(screen.getByText("Rehearse"), {
    dataTransfer: { setData: vi.fn() },
  });
  fireEvent.drop(screen.getByLabelText("Open " + longDate("2026-12-17")));
  expect(p.put).toHaveBeenCalledWith({
    ...item,
    date: "2026-12-17",
    data: { ...item.data, monthDay: undefined },
  });
});
it("checks a task directly on the calendar and keeps its identity", () => {
  const p = props();
  render(<Calendar {...p} />);
  click("Month");
  expect(screen.queryByText("return (")).toBeNull();
  fireEvent.click(screen.getByLabelText("Complete Rehearse"));
  expect(p.put).toHaveBeenCalledWith({
    ...task,
    data: { ...task.data, done: true },
  });
});
it("keeps the month label compact with details in the accessible name", () => {
  const scheduled = {
    ...task,
    data: { ...task.data, time: "10:30", minutes: 45 },
  };
  render(<Calendar {...props()} items={[scheduled]} />);
  click("Month");
  const block = screen.getByRole("button", { name: /10:30.*45m.*Rehearse/ });
  expect(block.textContent).toBe("10:30Rehearse");
});
it("does not invent an estimate when dragging to a timed slot", () => {
  const p = props();
  render(<Calendar {...p} items={[{ ...task, data: { list: "Work" } }]} />);
  fireEvent.dragStart(screen.getByText("Rehearse"), {
    dataTransfer: { setData: vi.fn() },
  });
  fireEvent.drop(screen.getByLabelText("New task 2026-12-15 15:00"));
  expect(p.put).toHaveBeenCalledWith(
    expect.objectContaining({ data: { time: "15:00", list: "Work" } }),
  );
});
it("includes older sessions in history and total time only", () => {
  const p = props(),
    old = {
      ...example[1],
      date: "2026-12-13",
      id: 90,
      title: "Study",
      data: { minutes: 55, time: "12:15" },
    };
  render(<Focus {...p} items={[old, ...example]} />);
  expect(
    screen.getByText("Today's focus").parentElement?.textContent,
  ).toContain("12m");
  expect(
    screen.getByText("Total focus time").parentElement?.textContent,
  ).toContain("1h 7m");
  fireEvent.click(screen.getByText("Study"));
  expect(p.edit).toHaveBeenCalledWith(old);
});
it("shows two entries in the same hour and keeps the calendar actions together", () => {
  const p = props();
  const { container } = render(
    <Calendar
      {...p}
      items={[
        ...p.items,
        { ...task, id: 99, title: "Call", data: { time: "10:00" } },
      ]}
    />,
  );
  for (const view of ["Week", "Day"]) {
    click(view);
    const slot = screen.getByText("Call").closest(".pl-slot");
    expect(slot?.querySelectorAll(".calEntry")).toHaveLength(2);
    expect(slot?.textContent).toContain("Practice");
    expect(container.querySelector(".calTools")?.textContent).toContain(
      "Month",
    );
    expect(screen.queryByText(/Drag a task/)).toBeNull();
  }
});
it("adjusts either edge with the keyboard, keeping the other edge fixed", () => {
  const p = props();
  const event = { ...task, data: { time: "10:00", minutes: 90, lead: 15 } };
  render(<Calendar {...p} items={[event]} />);
  fireEvent.keyDown(screen.getByLabelText("Resize start of Rehearse"), {
    key: "ArrowDown",
  });
  expect(p.put).toHaveBeenCalledWith({
    ...event,
    data: {
      ...event.data,
      time: "10:05",
      minutes: 85,
      reminder: today + "T09:50",
    },
  });
  fireEvent.keyDown(screen.getByLabelText("Resize end of Rehearse"), {
    key: "ArrowUp",
  });
  expect(p.put).toHaveBeenCalledWith({
    ...event,
    data: { ...event.data, minutes: 85, reminder: today + "T09:45" },
  });
});
it("keeps overlapping events across the hour boundary in distinct lanes", () => {
  const { container } = render(
    <Calendar
      {...props()}
      items={[{ ...task, data: { time: "09:45", minutes: 90 } }, example[1]]}
    />,
  );
  const entries = container.querySelectorAll<HTMLElement>(".calEntry");
  expect(entries[0].style.left).not.toEqual(entries[1].style.left);
  expect(entries[0].style.height).toContain("150%");
});
it("preserves a late task's minute when dragging its minimum-height rectangle horizontally", () => {
  const p = props();
  render(
    <Calendar
      {...p}
      items={[{ ...task, data: { time: "23:55", minutes: 5 } }]}
    />,
  );
  const source = screen.getByText("Rehearse");
  const target = screen.getByLabelText("New task 2026-12-15 23:00");
  source.closest(".calEntry")!.getBoundingClientRect = () =>
    new DOMRect(0, 822, 120, 18);
  target.closest(".pl-slot")!.getBoundingClientRect = () =>
    new DOMRect(120, 800, 120, 40);
  const drag = (node: Element, type: string) =>
    fireEvent(
      node,
      Object.assign(new MouseEvent(type, { bubbles: true, clientY: 831 }), {
        dataTransfer: { setData: vi.fn() },
      }),
    );
  drag(source, "dragstart");
  drag(target, "drop");
  expect(p.put).toHaveBeenCalledWith(
    expect.objectContaining({
      date: "2026-12-15",
      data: expect.objectContaining({ time: "23:55" }),
    }),
  );
});
it("filters linked time by priority without classing unlinked records as low or none", () => {
  const high = { ...task, data: { ...task.data, priority: 3 } };
  const linked = { ...example[1], data: { ...example[1].data, taskId: 7 } };
  const items = [high, linked, ...example.slice(2)];
  const filtered = summarize(items, today, "Hobbies", "3");
  expect(filtered).toMatchObject({
    planned: 25,
    byList: [{ name: "Hobbies", planned: 25, actual: 12 }],
  });
  expect(summarize(items, today, "", "0")).toMatchObject({
    tasks: 0,
    total: 1,
  });
  expect(summarize(items, today, "Work", "3").byList).toEqual([]);
  render(<Insights {...props()} items={items} />);
  fireEvent.click(screen.getByRole("combobox", { name: "Insights priority" }));
  fireEvent.click(screen.getByRole("option", { name: "High" }));
  expect(screen.getByText("Practice")).toBeTruthy();
  fireEvent.click(screen.getByText("Reset"));
  expect(screen.getByText("Practice")).toBeTruthy();
  expect(screen.queryByText("Walk")).toBeNull();
});
it("shows completions on their actual date while retaining historical scheduled dates", () => {
  const done = {
    ...task,
    title: "Checked today",
    date: "2026-11-25",
    data: { ...task.data, done: true, completedOn: today },
  };
  const legacy = {
    ...task,
    id: 30,
    date: "2026-12-13",
    title: "Earlier",
    data: { ...task.data, done: true },
  };
  const items = [done, legacy];
  const report = summarize(items, today);
  expect(report.days[6].completed).toEqual([done]);
  expect(report.days[5].completed).toEqual([legacy]);
  expect(report.days[6].planned).toBe(0);
  render(<Insights {...props()} items={items} />);
  expect(screen.getByText("Checked today")).toBeTruthy();
  click("Dec 13 · 0m focus");
  expect(
    screen.getByText("Done · scheduled date").parentElement?.textContent,
  ).toContain("Earlier");
  expect(screen.getByText("Scheduled tasks (1)")).toBeTruthy();
  expect(screen.getByText(/Older tasks/)).toBeTruthy();
});
it("compares scheduled habit goals, separates partial progress and does not mark today missed", () => {
  const item: Item = {
    ...task,
    kind: "habit",
    title: "Stretch",
    date: "2026-12-01",
    data: {
      frequency: "weekly",
      weekdays: [1, 3, 5],
      goal: 2,
      days: ["2026-12-02", "2026-12-04", "2026-12-09"],
      progress: { "2026-12-11": 1, [today]: 1 },
    },
  };
  const report = summarize([item], today);
  expect(report).toMatchObject({
    total: 3,
    checks: 1,
    habits: [
      {
        pending: true,
        missed: ["2026-12-11"],
        previous: { checks: 2, total: 3 },
      },
    ],
  });
  expect(
    summarize([item], "2026-12-07", "", "", today).habits[0].missed,
  ).toEqual(["2026-12-07"]);
  render(<Insights {...props()} items={[item]} />);
  expect(screen.getByText(/Missed Dec 11 · Today 1 of 2/)).toBeTruthy();
  expect(screen.getByText(/Previous week 2 of 3/)).toBeTruthy();
});
it("counts up, excludes stopwatch pauses and keeps the task after reload", async () => {
  vi.useFakeTimers();
  const p = props();
  const v = render(<Focus {...p} focusId={7} />);
  click("Stopwatch");
  click("Start");
  act(() => vi.advanceTimersByTime(65000));
  click("Pause");
  v.unmount();
  act(() => vi.advanceTimersByTime(120000));
  render(<Focus {...p} />);
  expect(screen.getByRole("timer").textContent).toBe("01:05");
  click("Continue");
  act(() => vi.advanceTimersByTime(56000));
  await act(async () => click("Finish"));
  expect(p.put).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ minutes: 2, taskId: 7 }),
    }),
  );
  expect(screen.getByRole("timer").textContent).toBe("00:00");
});
it("stores both durations, restores a paused rest and never logs the break", async () => {
  vi.useFakeTimers();
  const p = props();
  const v = render(<Focus {...p} />);
  click("Edit focus and rest durations");
  fireEvent.change(screen.getByLabelText("Focus minutes"), {
    target: { value: "1" },
  });
  fireEvent.change(screen.getByLabelText("Rest minutes"), {
    target: { value: "2" },
  });
  click("OK");
  click("Start");
  click("Edit focus and rest durations");
  act(() => vi.advanceTimersByTime(70000));
  await act(async () => click("Finish"));
  expect(screen.getByRole("timer").textContent).toBe("02:00");
  expect(screen.queryByLabelText("Rest minutes")).toBeNull();
  click("Start rest");
  act(() => vi.advanceTimersByTime(15000));
  click("Pause");
  v.unmount();
  render(<Focus {...p} />);
  expect(screen.getByRole("timer").textContent).toBe("01:45");
  click("Continue");
  act(() => vi.advanceTimersByTime(105000));
  click("Back to focus");
  expect(screen.getByRole("timer").textContent).toBe("01:00");
  expect(p.put).toHaveBeenCalledTimes(1);
});
it("keeps elapsed work when editing a paused clock and rejects shortening below elapsed time", async () => {
  vi.useFakeTimers();
  const p = props();
  render(<Focus {...p} />);
  click("Start");
  act(() => vi.advanceTimersByTime(90000));
  click("Pause");
  click("Edit focus and rest durations");
  const input = screen.getByLabelText("Focus minutes");
  fireEvent.change(input, { target: { value: "1" } });
  click("OK");
  expect(screen.getByRole("alert").textContent).toContain("elapsed");
  fireEvent.change(input, { target: { value: "3" } });
  click("OK");
  expect(screen.getByRole("timer").textContent).toBe("01:30");
  await act(async () => click("Finish"));
  expect(p.put).toHaveBeenCalledWith(
    expect.objectContaining({ data: expect.objectContaining({ minutes: 1 }) }),
  );
});
it("protects sessions shorter than a minute when Finish is pressed", async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.useFakeTimers();
  const p = props();
  render(
    <Confirmations>
      <Focus {...p} />
    </Confirmations>,
  );
  click("Start");
  act(() => vi.advanceTimersByTime(16000));
  click("Pause");
  click("Finish");
  expect(screen.getByText("End this short session?")).toBeTruthy();
  click("Cancel");
  expect(screen.getByRole("timer").textContent).toBe("24:44");
  expect(p.put).not.toHaveBeenCalled();
});
it("switches mid-Pomo and restores each clock independently without saving on switch", async () => {
  vi.useFakeTimers();
  const p = props();
  const view = render(<Focus {...p} focusId={7} />);
  const clock = () => screen.getByRole("timer").textContent;
  click("Start");
  act(() => vi.advanceTimersByTime(16000));
  click("Stopwatch");
  expect(clock()).toBe("00:00");
  click("Start");
  act(() => vi.advanceTimersByTime(65000));
  click("Pomo");
  expect(clock()).toBe("24:44");
  expect(p.put).not.toHaveBeenCalled();
  click("Continue");
  act(() => vi.advanceTimersByTime(45000));
  click("Pause");
  click("Stopwatch");
  expect(clock()).toBe("01:05");
  view.unmount();
  act(() => vi.advanceTimersByTime(300000));
  render(<Focus {...p} />);
  expect(clock()).toBe("01:05");
  await act(async () => click("Finish"));
  expect(p.put).toHaveBeenCalledTimes(1);
  click("Pomo");
  expect(clock()).toBe("23:59");
  await act(async () => click("Finish"));
  expect(p.put).toHaveBeenCalledTimes(2);
  expect(localStorage.getItem("tempo.timer.v1")).toBeNull();
});
it("keeps a running stopwatch when an earlier Pomo finishes saving after navigation", async () => {
  vi.useFakeTimers();
  const p = props();
  let resolve!: (x: Item) => void;
  p.put = vi.fn(
    () =>
      new Promise<Item>((done) => {
        resolve = done;
      }),
  );
  const first = render(<Focus {...p} />);
  click("Start");
  act(() => vi.advanceTimersByTime(61000));
  click("Finish");
  first.unmount();
  render(<Focus {...p} />);
  click("Stopwatch");
  click("Start");
  act(() => vi.advanceTimersByTime(7000));
  await act(async () => resolve(example[1]));
  expect(screen.getByRole("timer").textContent).toBe("00:07");
  click("Pomo");
  expect(screen.getByRole("timer").textContent).toBe("25:00");
});
it("moves focus and selection together across shared view controls", () => {
  for (const [name, view] of [
    ["Calendar view", <Calendar {...props()} />],
    ["Timer mode", <Focus {...props()} />],
  ] as const) {
    const page = render(view);
    const group = screen.getByRole("group", { name });
    const buttons = within(group).getAllByRole("button");
    buttons[0].focus();
    for (const [key, index] of [
      ["ArrowLeft", buttons.length - 1],
      ["ArrowRight", 0],
      ["End", buttons.length - 1],
      ["Home", 0],
    ] as const) {
      fireEvent.keyDown(document.activeElement!, { key });
      expect(document.activeElement).toBe(buttons[index]);
      expect(within(group).getByRole("button", { pressed: true })).toBe(
        buttons[index],
      );
    }
    page.unmount();
  }
});
it("selects the focused first option on Home even if another view was active", () => {
  render(<Calendar {...props()} />);
  const day = within(
    screen.getByRole("group", { name: "Calendar view" }),
  ).getByRole("button", { name: "Day" });
  day.focus();
  fireEvent.keyDown(day, { key: "Home" });
  expect(day.getAttribute("aria-pressed")).toBe("true");
});

it("reserves space for dates, cell padding and gaps before adding a month row", () => {
  expect(monthRowCapacity(28 + 6 * 56)).toBe(0);
  expect(monthRowCapacity(28 + 6 * 57)).toBe(1);
  expect(monthRowCapacity(28 + 6 * 80)).toBe(1);
  expect(monthRowCapacity(28 + 6 * 81)).toBe(2);
});
it("lists every unscheduled task in the side tray, not in Month", () => {
  render(
    <Calendar
      {...props()}
      items={[task, { ...task, id: 12, title: "Stretch" }]}
    />,
  );
  const tray = screen.getByRole("complementary", { name: "Unscheduled" });
  expect(within(tray).getByText("Rehearse")).toBeTruthy();
  expect(within(tray).getByText("Stretch")).toBeTruthy();
  click("Month");
  expect(
    screen.queryByRole("complementary", { name: "Unscheduled" }),
  ).toBeNull();
});
it("suggests a break in a card when rest is ready", () => {
  const now = Date.now();
  localStorage.setItem(
    "tempo.timer.v1",
    JSON.stringify({
      session: {
        phase: "rest",
        ready: true,
        start: now,
        duration: 300000,
        remaining: 300000,
        since: null,
      },
      other: null,
    }),
  );
  render(<Focus {...props()} />);
  expect(screen.getByRole("status").textContent).toContain("Time for a break.");
});
it("shows the break card once focus passes the break setting", () => {
  const now = Date.now();
  localStorage.setItem(
    "tempo.timer.v1",
    JSON.stringify({
      session: {
        phase: "focus",
        start: now - 120000,
        duration: 1500000,
        remaining: 1380000,
        since: null,
      },
      other: null,
    }),
  );
  render(
    <Focus
      {...props()}
      items={[
        ...example,
        {
          date: today,
          id: 30,
          kind: "settings",
          title: "",
          data: { breakMinutes: 1 },
        },
      ]}
    />,
  );
  expect(screen.getByRole("status").textContent).toContain("Time for a break.");
  expect(
    screen
      .getByRole("progressbar", { name: "Timer progress" })
      .getAttribute("aria-valuenow"),
  ).toBe("8");
});
it("keeps unscheduled tasks out of the time grid and labels focus blocks", () => {
  const { container } = render(<Calendar {...props()} />);
  const tray = screen.getByRole("complementary", { name: "Unscheduled" });
  expect(within(tray).getByText("Rehearse")).toBeTruthy();
  for (const slot of container.querySelectorAll(".pl-slot"))
    expect(slot.textContent).not.toContain("Rehearse");
  expect(
    screen.getByRole("button", { name: /^Focus · .*Practice$/ }),
  ).toBeTruthy();
});
it("deletes a focus record only after confirming", async () => {
  const p = props();
  const remove = vi.fn(async () => {});
  render(
    <Confirmations>
      <Focus {...p} remove={remove} />
    </Confirmations>,
  );
  click("Delete Practice 10:45");
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(remove).not.toHaveBeenCalled();
  click("Delete Practice 10:45");
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  });
  expect(remove).toHaveBeenCalledWith(expect.objectContaining({ id: 8 }));
});

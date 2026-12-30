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
import { Calendar, Focus, Insights } from "./Planner";
import { shift, type Item, type Props } from "./model";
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
it("shows daily focus minutes in Insights without percentages and keeps habits off the calendar day and week", () => {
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
it("adds at half past and keeps the grabbed edge until the time changes", () => {
  const p = props();
  const event = { ...task, data: { time: "10:00", minutes: 60 } };
  const { container } = render(<Calendar {...p} items={[event]} />);
  click("New task 2026-12-15 08:30");
  expect(p.edit).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ time: "08:30" }),
    }),
  );
  const edge = screen.getByLabelText("Resize end of Rehearse");
  edge.setPointerCapture = vi.fn();
  edge.hasPointerCapture = () => true;
  const pointer = (type: string, clientY: number) =>
    fireEvent(
      edge,
      new MouseEvent(type, { bubbles: true, cancelable: true, clientY }),
    );
  const ghost = () => container.querySelector(".calPreview")?.textContent;
  pointer("pointerdown", 100);
  expect(ghost()).toContain("10:00–11:00");
  pointer("pointermove", 105);
  expect(ghost()).toContain("10:00–11:00");
  pointer("pointermove", 200);
  expect(ghost()).not.toContain("10:00–11:00");
  pointer("pointerup", 200);
  const saved = vi.mocked(p.put).mock.calls[0][0];
  expect(saved.data.minutes! % 15).toBe(0);
  expect(p.edit).toHaveBeenCalledTimes(1);
  pointer("pointerdown", 100);
  pointer("pointerup", 100);
  expect(p.edit).toHaveBeenLastCalledWith(event);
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
  render(<Insights {...props()} items={items} />);
  fireEvent.click(screen.getByRole("combobox", { name: "Insights priority" }));
  fireEvent.click(screen.getByRole("option", { name: "High" }));
  expect(
    screen.getByRole("button", { name: "Dec 14 · 12m focus" }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("combobox", { name: "Insights priority" }));
  fireEvent.click(screen.getByRole("option", { name: "None" }));
  expect(
    screen.getByRole("button", { name: "Dec 14 · 0m focus" }),
  ).toBeTruthy();
  fireEvent.click(screen.getByText("Reset"));
  expect(
    screen.getByRole("button", { name: "Dec 14 · 12m focus" }),
  ).toBeTruthy();
  expect(screen.queryByText("Walk")).toBeNull();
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
it("puts tasks without a time on top of their own day, in Day and Week", () => {
  render(
    <Calendar
      {...props()}
      items={[task, { ...task, id: 12, title: "Stretch", date: "2026-12-15" }]}
    />,
  );
  const top = (date: string) =>
    within(screen.getByRole("group", { name: "No time, " + longDate(date) }));
  expect(top(today).getByText("Rehearse")).toBeTruthy();
  expect(top(today).queryByText("Stretch")).toBeNull();
  expect(top("2026-12-15").getByText("Stretch")).toBeTruthy();
  click("Day");
  expect(top(today).getByText("Rehearse")).toBeTruthy();
  expect(screen.queryByText("Stretch")).toBeNull();
  expect(screen.queryByRole("button", { name: "New task" })).toBeNull();
});
it("dropping a timed task on top of a day clears its time", () => {
  const p = props();
  const timed = { ...task, data: { ...task.data, time: "10:00" } };
  render(<Calendar {...p} items={[timed]} />);
  fireEvent.dragStart(screen.getByText("Rehearse"), {
    dataTransfer: { setData: vi.fn() },
  });
  fireEvent.drop(screen.getByLabelText("New task 2026-12-15"));
  expect(p.put).toHaveBeenCalledWith({
    ...timed,
    date: "2026-12-15",
    data: { ...timed.data, time: undefined },
  });
});
it("marks the current time on today only and moves it", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 14, 6, 30));
  const { container } = render(<Calendar {...props()} />);
  const line = () => container.querySelector<HTMLElement>(".calNow");
  expect(container.querySelectorAll(".calNow")).toHaveLength(1);
  expect(line()!.style.top).toBe("50%");
  expect(container.querySelector(".calNowTime")?.textContent).toBe("06:30");
  act(() => {
    vi.advanceTimersByTime(15 * 60000);
  });
  expect(line()!.style.top).toBe("75%");
  click("Next period");
  expect(line()).toBeNull();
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
it("keeps tasks without a time out of the hours and labels focus blocks", () => {
  const { container } = render(<Calendar {...props()} />);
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

it("lists the latest 100 focus records and shows more on request", () => {
  const items: Item[] = Array.from({ length: 130 }, (_, i) => ({
    id: i + 1,
    kind: "focus",
    title: "Session " + i,
    date: shift("2026-12-15", -i),
    data: { time: "10:00", minutes: 25, list: "Inbox" },
  }));
  render(<Focus {...props()} items={items} />);
  expect(document.querySelectorAll(".focusRecord")).toHaveLength(100);
  expect(screen.getByText("Session 0")).toBeTruthy();
  expect(screen.queryByText("Session 129")).toBeNull();
  click("Show more");
  expect(screen.getByText("Session 129")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
});
it("opens a task on a slight press of its edge without changing it", () => {
  const p = props();
  const event = { ...task, data: { time: "10:10", minutes: 60 } };
  render(<Calendar {...p} items={[event]} />);
  const edge = screen.getByLabelText("Resize start of Rehearse");
  edge.setPointerCapture = vi.fn();
  edge.hasPointerCapture = () => true;
  for (const [type, clientY] of [
    ["pointerdown", 100],
    ["pointermove", 103],
    ["pointerup", 103],
  ] as const)
    fireEvent(edge, new MouseEvent(type, { bubbles: true, clientY }));
  expect(p.put).not.toHaveBeenCalled();
  expect(p.edit).toHaveBeenCalledWith(event);
});

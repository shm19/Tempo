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
  click("Open 2026-12-14");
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
  fireEvent.drop(screen.getByLabelText("Open 2026-12-17"));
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
  expect(screen.getByText("February 2028")).toBeTruthy();
  click("Open 2028-02-29");
  expect(screen.getByText("Tuesday, Feb 29, 2028")).toBeTruthy();
});
it("resumes from storage, excludes pauses and saves actual whole minutes once", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 14, 12, 0));
  const p = props();
  const view = render(<Focus {...p} focusId={7} />);
  click("Start focus");
  act(() => vi.advanceTimersByTime(30000));
  click("Pause");
  view.unmount();
  act(() => vi.advanceTimersByTime(420000));
  render(<Focus {...p} />);
  expect(screen.getByRole("timer").textContent).toBe("24:30");
  click("Resume");
  act(() => vi.advanceTimersByTime(36000));
  await act(async () => {
    click("Finish & save");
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
  fireEvent.change(screen.getByLabelText("Custom minutes"), {
    target: { value: "1" },
  });
  click("Start focus");
  act(() => vi.advanceTimersByTime(100000));
  await act(async () => {
    click("Save session");
  });
  expect(screen.getByRole("alert").textContent).toContain("paused");
  expect(localStorage.length).toBe(1);
  expect(p.put).toHaveBeenCalledWith(
    expect.objectContaining({ data: expect.objectContaining({ minutes: 1 }) }),
  );
});
it("tracks planned versus recorded minutes and counts only active habit days", () => {
  const report = summarize(
    [...example, { ...task, id: 20, date: "2026-12-07" }],
    today,
  );
  expect(report).toMatchObject({
    tasks: 1,
    done: 0,
    focus: 12,
    rate: 100,
    total: 1,
  });
  expect(report.days.at(-1)).toMatchObject({
    mood: 3,
    actual: 42,
    planned: 25,
  });
  const { container } = render(<Insights {...props()} />);
  expect(
    within(container).getByRole("button", {
      name: "Dec 14 · 25m planned · 42m recorded",
    }),
  ).toBeTruthy();
  click("Earlier week");
  expect(screen.getByText("0 / 0")).toBeTruthy();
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
  fireEvent.drop(screen.getByLabelText("Open 2026-12-17"));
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

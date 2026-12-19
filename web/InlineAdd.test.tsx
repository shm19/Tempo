import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Tasks } from "./Tasks";
import { CalendarProvider } from "./CalendarContext";
import { dayKey, type Props } from "./model";

const today = dayKey(new Date());
const put = vi.fn(async (x) => ({ ...x, id: 50, version: 1 }));
const edit = vi.fn();
const announce = vi.fn();
const base: Props = { today, items: [], put, edit };
const show = (page: string, list?: string) =>
  render(
    <Tasks
      {...base}
      page={page}
      list={list}
      help={vi.fn()}
      announce={announce}
    />,
  );
const field = () => screen.getByLabelText<HTMLInputElement>("Add task");
const type = (value: string) =>
  fireEvent.change(field(), { target: { value } });
const enter = (shiftKey = false) =>
  fireEvent.keyDown(field(), { key: "Enter", shiftKey });
beforeEach(() => localStorage.clear());
afterEach(() => vi.clearAllMocks());

it("adds to Inbox with today's date on Today, keeps focus and opens no pane", async () => {
  show("Today");
  field().focus();
  type("Stretch");
  expect(screen.queryByText("Shift+Enter add description")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Date: Today" }).textContent,
  ).toContain("Today");
  expect(field().getAttribute("aria-describedby")).toBeNull();
  enter();
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Stretch",
        date: today,
        data: expect.objectContaining({ list: "Inbox" }),
      }),
    ),
  );
  await waitFor(() => expect(announce).toHaveBeenCalled());
  expect(field().value).toBe("");
  expect(document.activeElement).toBe(field());
  expect(edit).not.toHaveBeenCalled();
});

it("opens the task details with the current list and date without submitting text", () => {
  show("Tasks", "Work");
  type("Keep this draft");
  fireEvent.click(
    screen.getByRole("button", { name: "Add task with details" }),
  );
  expect(edit).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "",
      date: "",
      data: expect.objectContaining({ list: "Work" }),
    }),
  );
  expect(field().value).toBe("Keep this draft");
  expect(put).not.toHaveBeenCalled();
});

it("adds in the open list without a date", async () => {
  show("Tasks", "Work");
  type("Write report");
  expect(screen.getByRole("button", { name: "Date: No date" })).toBeTruthy();
  enter();
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        date: "",
        data: expect.objectContaining({ list: "Work" }),
      }),
    ),
  );
});

it("recognises a typed date and shows it in the chip", async () => {
  show("Tasks", "Work");
  type("Call Sam tomorrow 9am");
  expect(document.querySelector(".dateChip")?.textContent).toContain("09:00");
  enter();
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Call Sam",
        data: expect.objectContaining({ time: "09:00" }),
      }),
    ),
  );
});

it("Shift+Enter adds a description line, Enter saves both and Esc clears", async () => {
  show("Today");
  type("Plan trip");
  enter(true);
  const note = screen.getByLabelText("Task description");
  fireEvent.change(note, { target: { value: "Flights and hotel" } });
  fireEvent.keyDown(note, { key: "Enter" });
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Plan trip",
        data: expect.objectContaining({ body: "Flights and hotel" }),
      }),
    ),
  );
  expect(screen.queryByLabelText("Task description")).toBeNull();
  type("Draft");
  enter(true);
  fireEvent.keyDown(field(), { key: "Escape" });
  expect(field().value).toBe("");
  expect(screen.queryByLabelText("Task description")).toBeNull();
});

it("ignores Enter during composition and adds once on a double Enter", async () => {
  show("Tasks", "Work");
  type("Once");
  fireEvent.keyDown(field(), { key: "Enter", isComposing: true });
  fireEvent.keyDown(field(), { key: "Enter", keyCode: 229 });
  expect(put).not.toHaveBeenCalled();
  enter();
  enter();
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put).toHaveBeenCalledTimes(1);
});

it("uses the date picked in the chip for the next add only", async () => {
  show("Tasks", "Work");
  fireEvent.click(screen.getByRole("button", { name: "Date: No date" }));
  fireEvent.click(screen.getByRole("button", { name: "Tomorrow" }));
  type("Pay rent");
  enter();
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Pay rent",
        date: expect.stringMatching(/^\d{4}-/),
      }),
    ),
  );
  await waitFor(() => expect(field().value).toBe(""));
  expect(screen.getByRole("button", { name: "Date: No date" })).toBeTruthy();
});

it("labels the chip in the Shamsi calendar", () => {
  render(
    <CalendarProvider system="shamsi">
      <Tasks {...base} page="Tasks" list="Work" help={vi.fn()} />
    </CalendarProvider>,
  );
  type("Call on December 28 2026");
  const chip = document.querySelector(".dateChip")!.textContent!;
  expect(chip).toMatch(/Dey/);
  expect(chip).not.toMatch(/Dec/);
});

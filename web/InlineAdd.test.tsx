import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Tasks } from "./Tasks";
import { CalendarProvider } from "./CalendarContext";
import { dayKey, shift, type Item, type Props } from "./model";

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
  type("Call on December 28 2099");
  const chip = document.querySelector(".dateChip")!.textContent!;
  expect(chip).toMatch(/Dey/);
  expect(chip).not.toMatch(/Dec/);
});

const choices = () =>
  screen
    .queryAllByRole("option")
    .map((o) => o.textContent?.replace("current", ""));
const press = (key: string) => fireEvent.keyDown(field(), { key });

it("opens the list picker on ~, filters, and Enter picks instead of submitting", async () => {
  show("Today");
  type("Call ~");
  expect(field().getAttribute("role")).toBe("combobox");
  expect(field().getAttribute("aria-expanded")).toBe("true");
  expect(choices()).toEqual([
    "Inbox",
    "Hobbies",
    "Soul",
    "Career",
    "Work",
    "Buying list",
  ]);
  type("Call ~wo");
  expect(choices()).toEqual(["Work"]);
  expect(field().getAttribute("aria-activedescendant")).toBe(
    screen.getAllByRole("option")[0].id,
  );
  enter();
  expect(put).not.toHaveBeenCalled();
  expect(field().value).toBe("Call ~Work ");
  expect(field().getAttribute("aria-expanded")).toBe("false");
  enter();
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Call",
        data: expect.objectContaining({ list: "Work" }),
      }),
    ),
  );
});

it("moves with arrows and picks a list by click", () => {
  show("Today");
  type("~");
  press("ArrowDown");
  press("ArrowDown");
  enter();
  expect(field().value).toBe("~Soul ");
  type("x ~");
  fireEvent.click(screen.getByRole("option", { name: "Career" }));
  expect(field().value).toBe("x ~Career ");
});

it("opens the priority picker on ! and applies it", async () => {
  show("Today");
  type("Pay rent !");
  expect(choices()).toEqual(["High", "Medium", "Low", "None"]);
  press("ArrowDown");
  enter();
  expect(field().value).toBe("Pay rent !Medium ");
  enter();
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Pay rent",
        data: expect.objectContaining({ priority: 2 }),
      }),
    ),
  );
});

it("Escape closes only the popup and keeps the text", () => {
  show("Today");
  type("Keep ~");
  press("Escape");
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(field().value).toBe("Keep ~");
});

it("does not open inside a word", () => {
  show("Today");
  type("Hello!");
  expect(screen.queryByRole("listbox")).toBeNull();
  type("a~b");
  expect(screen.queryByRole("listbox")).toBeNull();
});

it("strips manually typed tokens on submit", async () => {
  show("Today");
  type("buy milk ~work !high ");
  enter();
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "buy milk",
        data: expect.objectContaining({ list: "Work", priority: 3 }),
      }),
    ),
  );
});

const withList = (list: string) =>
  render(
    <Tasks
      {...base}
      items={
        [
          { id: 9, kind: "task", title: "x", date: today, data: { list } },
        ] as Item[]
      }
      page="Today"
      help={vi.fn()}
      announce={announce}
    />,
  );

it("picks at a mid-text caret and keeps the rest", () => {
  show("Today");
  type("Call ~ mom");
  field().setSelectionRange(6, 6);
  fireEvent.select(field());
  enter();
  expect(field().value).toBe("Call ~Inbox mom");
});

it("closes when the caret leaves the token", () => {
  show("Today");
  type("Call ~wo");
  expect(screen.getByRole("listbox")).toBeTruthy();
  field().setSelectionRange(2, 2);
  fireEvent.select(field());
  expect(screen.queryByRole("listbox")).toBeNull();
});

it("handles list names with spaces and emoji", async () => {
  withList("Side Gig ✨");
  type("Ship ~side");
  expect(choices()).toEqual(["Side Gig ✨"]);
  enter();
  expect(field().value).toBe("Ship ~Side Gig ✨ ");
  enter();
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Ship",
        data: expect.objectContaining({ list: "Side Gig ✨" }),
      }),
    ),
  );
});

it("Shift+Enter with the menu open still opens the description", () => {
  show("Today");
  type("Note ~");
  fireEvent.keyDown(field(), { key: "Enter", shiftKey: true });
  expect(screen.getByLabelText("Task description")).toBeTruthy();
  expect(field().value).toBe("Note ~");
});

it("keeps the date and strips a list token", async () => {
  show("Today");
  type("call mom tomorrow ~Work ");
  enter();
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "call mom",
        date: shift(today, 1),
        data: expect.objectContaining({ list: "Work" }),
      }),
    ),
  );
});

it("marks the active option selected and shows the current one", () => {
  show("Today");
  type("~");
  const options = screen.getAllByRole("option");
  expect(options[0].getAttribute("aria-selected")).toBe("true");
  expect(options[0].textContent).toContain("current");
  press("ArrowDown");
  expect(screen.getAllByRole("option")[1].getAttribute("aria-selected")).toBe(
    "true",
  );
  expect(field().getAttribute("aria-expanded")).toBe("true");
  press("Escape");
  expect(field().getAttribute("aria-expanded")).toBe("false");
  expect(field().getAttribute("aria-controls")).toBeNull();
});

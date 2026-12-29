import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { Tasks } from "./Tasks";
import { taskDraft, shift, type Item } from "./model";
import { cleanFilter, filterKey } from "./taskFilter";

const today = "2026-12-14";
const make = (
  id: number,
  title: string,
  list: string,
  date: string,
  priority = 0,
): Item => ({
  ...taskDraft(title, date, list),
  id,
  data: { list, priority },
});
const items = [
  make(1, "Late", "Work", shift(today, -2), 3),
  make(2, "Soon", "Career", shift(today, 1), 1),
  make(3, "Zebra", "Work", today),
  make(4, "Loose", "Inbox", ""),
  make(5, "Far", "Work", shift(today, 5), 2),
];
const base = {
  today,
  put: vi.fn(),
  edit: vi.fn(),
  help: vi.fn(),
  query: "",
  go: vi.fn(),
  items,
};
const view = (
  page = "Tasks",
  list?: string,
  extra: Partial<Parameters<typeof Tasks>[0]> = {},
) => render(<Tasks {...base} page={page} list={list} {...extra} />);
const open = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
const names = () =>
  screen
    .getAllByText(/^(Late|Soon|Zebra|Loose|Far|Edge|Out|Held|Cut)$/)
    .map((x) => x.textContent);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it("shows every open task and no chips by default", () => {
  view();
  expect(names()).toHaveLength(5);
  expect(screen.queryByLabelText("Active filters")).toBeNull();
  expect(screen.queryByLabelText("Filter and sort")).toBeNull();
});

it("filters by list with removable chips and Clear", () => {
  view();
  open();
  fireEvent.click(screen.getByRole("checkbox", { name: /^Career/ }));
  expect(names()).toEqual(["Soon"]);
  expect(screen.getByLabelText("Active filters").textContent).toContain(
    "Career",
  );
  fireEvent.click(screen.getByRole("button", { name: "Remove Career" }));
  expect(names()).toHaveLength(5);
  fireEvent.click(screen.getByRole("radio", { name: "Overdue" }));
  expect(names()).toEqual(["Late"]);
  fireEvent.click(
    within(screen.getByLabelText("Active filters")).getByRole("button", {
      name: "Clear",
    }),
  );
  expect(names()).toHaveLength(5);
  expect(screen.queryByLabelText("Active filters")).toBeNull();
});

it("filters by priority", () => {
  view();
  open();
  fireEvent.click(screen.getByRole("radio", { name: "High" }));
  expect(names()).toEqual(["Late"]);
  fireEvent.click(screen.getByRole("radio", { name: "No priority" }));
  expect(names()).toEqual(expect.arrayContaining(["Zebra", "Loose"]));
  expect(names()).toHaveLength(2);
  expect(
    screen.getByRole("button", { name: "Remove No priority" }),
  ).toBeTruthy();
});

it("filters by each Due choice", () => {
  view();
  open();
  const due = (name: string) =>
    fireEvent.click(screen.getByRole("radio", { name }));
  due("Today");
  expect(names()).toEqual(["Zebra"]);
  due("Tomorrow");
  expect(names()).toEqual(["Soon"]);
  due("Next 7 days");
  expect(names().sort()).toEqual(["Far", "Soon", "Zebra"]);
  due("No date");
  expect(names()).toEqual(["Loose"]);
  due("Overdue");
  expect(names()).toEqual(["Late"]);
});

it("sorts and shows the sort as a chip", () => {
  view();
  open();
  fireEvent.click(screen.getByRole("radio", { name: "Title" }));
  expect(screen.getByLabelText("Active filters").textContent).toContain(
    "Sorted by title",
  );
  const rows = screen.getAllByText(
    /^(Late|Soon|Zebra|Loose|Far|Edge|Out|Held|Cut)$/,
  );
  const inbox = rows.filter((r) => r.textContent === "Loose");
  expect(inbox).toHaveLength(1);
  const work = rows
    .map((r) => r.textContent)
    .filter((t) => ["Far", "Late", "Zebra"].includes(t ?? ""));
  expect(work).toEqual(["Far", "Late", "Zebra"]);
  fireEvent.click(
    screen.getByRole("button", { name: "Remove Sorted by title" }),
  );
  expect(screen.queryByLabelText("Active filters")).toBeNull();
});

it("remembers filters per page and drops lists that no longer exist", () => {
  const first = view("Tasks");
  open();
  fireEvent.click(screen.getByRole("checkbox", { name: /^Career/ }));
  first.unmount();
  view("Tasks");
  expect(names()).toEqual(["Soon"]);
  cleanup();
  view("Today");
  expect(screen.queryByLabelText("Active filters")).toBeNull();
  cleanup();
  localStorage.setItem(
    filterKey("Tasks"),
    JSON.stringify({ lists: ["Gone"], prio: "9", due: "x", sort: "y" }),
  );
  view("Tasks");
  expect(names()).toHaveLength(5);
  expect(screen.queryByLabelText("Active filters")).toBeNull();
  expect(cleanFilter("junk", ["Work"]).sort).toBe("manual");
});

it("survives unreadable stored JSON", () => {
  localStorage.setItem(filterKey("Tasks"), "{nope");
  view("Tasks");
  expect(names()).toHaveLength(5);
});

it("hides the Lists section inside a list and keeps the old controls gone", () => {
  view("Tasks", "Work");
  open();
  expect(screen.queryByRole("region", { name: "Lists" })).toBeNull();
  expect(screen.getByRole("radiogroup", { name: "Due" })).toBeTruthy();
  expect(screen.queryByRole("combobox", { name: "Filter status" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Reverse" })).toBeNull();
});

it("filters Today's tasks too", () => {
  view("Today");
  open();
  fireEvent.click(screen.getByRole("radio", { name: "Overdue" }));
  expect(names()).toEqual(["Late"]);
});

const dueOnly = (id: number, title: string, due: string): Item => ({
  ...make(id, title, "Work", ""),
  data: { list: "Work", due },
});
const edge = [
  make(1, "Zebra", "Work", today),
  make(2, "Edge", "Work", shift(today, 6)),
  make(3, "Out", "Work", shift(today, 7)),
  dueOnly(4, "Held", shift(today, 2)),
  dueOnly(5, "Cut", shift(today, -1)),
  make(6, "Loose", "Work", ""),
];
it("Next 7 days runs from today to today plus 6", () => {
  view("Tasks", undefined, { items: edge });
  open();
  fireEvent.click(screen.getByRole("radio", { name: "Next 7 days" }));
  expect(names().sort()).toEqual(["Edge", "Held", "Zebra"]);
});

it("uses the date, else the deadline, for every Due option", () => {
  view("Tasks", undefined, { items: edge });
  open();
  const due = (name: string) =>
    fireEvent.click(screen.getByRole("radio", { name }));
  due("Overdue");
  expect(names()).toEqual(["Cut"]);
  due("No date");
  expect(names()).toEqual(["Loose"]);
  due("Tomorrow");
  expect(screen.queryByText("Held")).toBeNull();
  due("Today");
  expect(names()).toEqual(["Zebra"]);
});

it("words the chips for each Due choice", () => {
  view();
  open();
  const chip = (name: string, text: string) => {
    fireEvent.click(screen.getByRole("radio", { name }));
    expect(screen.getByLabelText("Active filters").textContent).toContain(text);
  };
  chip("Overdue", "Overdue");
  chip("Today", "Due today");
  chip("Tomorrow", "Due tomorrow");
  chip("Next 7 days", "Due next 7 days");
  chip("No date", "No date");
});

it("offers only Any, Overdue and Today on Today", () => {
  view("Today");
  open();
  const group = within(screen.getByRole("radiogroup", { name: "Due" }));
  expect(
    group.getAllByRole("radio").map((r) => r.parentElement?.textContent),
  ).toEqual(["Any", "Overdue", "Today"]);
  expect(group.queryByRole("radio", { name: "Next 7 days" })).toBeNull();
});

it("offers the old Estimate and Deadline sorts and nothing removed", () => {
  view();
  open();
  const sort = within(screen.getByRole("radiogroup", { name: "Sort" }));
  expect(
    sort.getAllByRole("radio").map((r) => r.parentElement?.textContent),
  ).toEqual([
    "Manual",
    "Due date",
    "Priority",
    "Title",
    "Estimate",
    "Deadline",
  ]);
  expect(screen.queryByText("Has reminder")).toBeNull();
  expect(screen.queryByText("Has deadline")).toBeNull();
});

it("offers Clear filter when nothing matches", () => {
  view();
  open();
  fireEvent.click(screen.getByRole("radio", { name: "Tomorrow" }));
  fireEvent.click(screen.getByRole("checkbox", { name: /^Inbox/ }));
  expect(screen.getByText("No matching tasks")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear filter" }));
  expect(names()).toHaveLength(5);
});

it("applies a fixed filter prop on top of the stored one", () => {
  view("Tasks", undefined, {
    filter: { lists: ["Work"], prio: "", due: "", sort: "manual" },
  });
  expect(names().sort()).toEqual(["Far", "Late", "Zebra"]);
  open();
  fireEvent.click(screen.getByRole("radio", { name: "Overdue" }));
  expect(names()).toEqual(["Late"]);
});

it("names the hand-made order on Today", () => {
  localStorage.setItem(
    "tempo-task-filter:Today",
    JSON.stringify({ sort: "manual" }),
  );
  view("Today");
  expect(screen.getByLabelText("Active filters").textContent).toContain(
    "Your own order",
  );
});

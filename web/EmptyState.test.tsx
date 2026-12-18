import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { EmptyState } from "./EmptyState";
import { Tasks } from "./Tasks";
import { defaultSmartLists } from "./smartLists";
import { dayKey, type SmartList } from "./model";

const today = dayKey(new Date());
const show = (page: string, list?: string, smart?: SmartList) =>
  render(
    <Tasks
      today={today}
      items={[]}
      put={vi.fn()}
      edit={vi.fn()}
      help={vi.fn()}
      page={page}
      list={list}
      smart={smart}
    />,
  );
const heading = () => screen.getByRole("heading", { level: 3 }).textContent;
beforeEach(() => localStorage.clear());

it("renders a hidden illustration, real text and an optional action", () => {
  const run = vi.fn();
  const { container } = render(
    <EmptyState
      art="search"
      title="No matching tasks"
      line="Try another search."
      action={{ label: "Clear filter", run }}
    />,
  );
  expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe(
    "true",
  );
  expect(
    screen.getByRole("heading", { name: "No matching tasks" }),
  ).toBeTruthy();
  expect(screen.getByText("Try another search.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear filter" }));
  expect(run).toHaveBeenCalledOnce();
});

it("leaves out the button when there is no action", () => {
  render(<EmptyState art="sun" title="Clear" line="Enjoy." />);
  expect(screen.queryByRole("button")).toBeNull();
});

it.each([
  ["Today", undefined, undefined, "Your day is clear"],
  ["Tasks", undefined, undefined, "No tasks yet"],
  ["Tasks", "Inbox", undefined, "Inbox is empty"],
  ["Tasks", "Career", undefined, "No tasks in Career"],
  ["Tasks", undefined, defaultSmartLists[0], "Nothing due tomorrow"],
  ["Tasks", undefined, defaultSmartLists[1], "Nothing due in the next 7 days"],
])("shows a calm empty state on %s %s %s", (page, list, smart, title) => {
  show(page, list, smart);
  expect(heading()).toBe(title);
  expect(screen.getByLabelText("Add task")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /New task/ })).toBeNull();
  expect(screen.queryByRole("button", { name: "Clear filter" })).toBeNull();
});

it("falls back to the smart list name when it has no date filter", () => {
  show("Tasks", undefined, {
    ...defaultSmartLists[0],
    name: "Errands",
    filter: { ...defaultSmartLists[0].filter, due: "", prio: "3" },
  });
  expect(heading()).toBe("Nothing in Errands");
});

it("points an empty list at the sidebar for dragging", () => {
  show("Tasks", "Career");
  expect(
    screen.getByText(
      "Add one above, or drag a task onto Career in the sidebar.",
    ),
  ).toBeTruthy();
});

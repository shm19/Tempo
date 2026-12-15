import { Confirmations } from "./Feedback";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { Tasks } from "./Tasks";
import { taskDraft, type Item, type Draft } from "./model";
function setup() {
  const today = "2026-12-15";
  const t: Item = {
    ...taskDraft("Plan", today, "Work"),
    id: 8,
    version: 2,
    data: {
      list: "Work",
      time: "09:00",
      lead: 30,
      reminder: today + "T08:30",
      done: false,
    },
  };
  const put = vi.fn(async (x: Draft) => ({ ...x, id: 8 })),
    edit = vi.fn(),
    remove = vi.fn(async () => {}),
    start = vi.fn();
  render(
    <Confirmations>
      <Tasks
        page="Today"
        items={[t]}
        today={today}
        put={put}
        edit={edit}
        query=""
        help={vi.fn()}
        remove={remove}
        start={start}
      />
    </Confirmations>,
  );
  return { put, edit, remove, start, t };
}
function menu() {
  fireEvent.contextMenu(screen.getByText("Plan"), {
    clientX: 100,
    clientY: 60,
  });
  return within(screen.getByRole("group", { name: "Actions for Plan" }));
}
it("edits date and priority from a right click without launching the editor", () => {
  const { put, t, edit } = setup();
  fireEvent.click(menu().getByLabelText("Tomorrow"));
  expect(put).toHaveBeenCalledWith({
    ...t,
    date: "2026-12-16",
    data: { ...t.data, reminder: "2026-12-16T08:30" },
  });
  fireEvent.click(menu().getByRole("button", { name: "High priority" }));
  expect(put).toHaveBeenCalledWith({ ...t, data: { ...t.data, priority: 3 } });
  expect(edit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Plan"));
  expect(edit).toHaveBeenCalledWith(t);
});
it("handles keyboard, touch, dismissal, subtask and focus", () => {
  const { put, start, t } = setup();
  fireEvent.keyDown(screen.getByText("Plan"), { key: "F10", shiftKey: true });
  fireEvent.keyDown(screen.getByText("Pin"), { key: "Escape" });
  expect(screen.queryByText("Pin")).toBeNull();
  expect(screen.queryByLabelText("Task actions for Plan")).toBeNull();
  vi.useFakeTimers();
  try {
    const title = screen.getByText("Plan");
    const touch = new Event("pointerdown", { bubbles: true });
    Object.assign(touch, { pointerType: "touch", clientX: 50, clientY: 80 });
    fireEvent(title, touch);
    act(() => vi.advanceTimersByTime(510));
    fireEvent.click(title, { detail: 1 });
    expect(screen.getByText("Pin")).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
  fireEvent.click(screen.getByText("Add subtask"));
  fireEvent.change(screen.getByLabelText("Checklist item"), {
    target: { value: "Read" },
  });
  fireEvent.click(screen.getByLabelText("Add item"));
  expect(put).toHaveBeenCalledWith({
    ...t,
    data: { ...t.data, steps: [{ title: "Read", done: false }] },
  });
  fireEvent.click(menu().getByText("Start focus"));
  expect(start).toHaveBeenCalledWith(t.id);
});
it("requires confirmation before deleting and leaves the source unchanged on duplicate", () => {
  const { put, t, remove } = setup();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  fireEvent.click(menu().getByText("Delete task"));
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Cancel"));
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(menu().getByText("Duplicate"));
  expect(put.mock.calls[0][0]).not.toHaveProperty("id");
  expect(put.mock.calls[0][0].data.reminder).toBeUndefined();
  expect(t.data.reminder).toBeTruthy();
  fireEvent.click(menu().getByText("Delete task"));
  fireEvent.click(screen.getByText("Delete"));
  expect(remove).toHaveBeenCalledExactlyOnceWith(t);
});
it("arrows past the closed list picker and opens the flyout with the right arrow", () => {
  setup();
  const group = menu();
  const picker = group.getByRole("button", { name: "Move to" });
  picker.focus();
  fireEvent.keyDown(picker, { key: "ArrowDown" });
  expect(document.activeElement).toBe(group.getByText("Start focus"));
  fireEvent.keyDown(group.getByText("Start focus"), { key: "ArrowUp" });
  expect(document.activeElement).toBe(picker);
  fireEvent.keyDown(picker, { key: "ArrowRight" });
  const input = group.getByRole("searchbox", { name: "Search lists" });
  expect(document.activeElement).toBe(input);
  fireEvent.keyDown(input, { key: "Escape" });
  expect(document.activeElement).toBe(picker);
  expect(group.queryByRole("searchbox")).toBeNull();
});

it("searches destinations by list name and moves the same task", () => {
  const { put, t } = setup();
  const group = menu();
  fireEvent.click(group.getByText("Move to"));
  expect(
    group.getByRole("button", { name: "Work" }).getAttribute("aria-pressed"),
  ).toBe("true");
  const query = group.getByLabelText("Search lists");
  fireEvent.change(query, { target: { value: "caRe" } });
  expect(group.queryByRole("button", { name: "Work" })).toBeNull();
  fireEvent.keyDown(query, { key: "Enter" });
  expect(put).toHaveBeenCalledWith({
    ...t,
    data: { ...t.data, list: "Career" },
  });
});
it("offers five date actions including clear", () => {
  const { put } = setup();
  const group = menu();
  for (const name of [
    "Today",
    "Tomorrow",
    "Next week",
    "Schedule task",
    "Clear date",
  ])
    expect(group.getByRole("button", { name })).toBeTruthy();
  fireEvent.click(group.getByLabelText("Clear date"));
  expect(put.mock.calls[0][0].data.reminder).toBeUndefined();
  expect(put.mock.calls[0][0].data.time).toBeUndefined();
});

import { fireEvent, render, screen, within } from "@testing-library/react";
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
    />,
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
  fireEvent.click(screen.getByLabelText("Task actions for Plan"));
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
  vi.stubGlobal(
    "confirm",
    vi.fn(() => false),
  );
  try {
    fireEvent.click(menu().getByText("Delete task"));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Duplicate"));
    expect(put.mock.calls[0][0]).not.toHaveProperty("id");
    expect(put.mock.calls[0][0].data.reminder).toBeUndefined();
    expect(t.data.reminder).toBeTruthy();
  } finally {
    vi.unstubAllGlobals();
  }
});
it("arrows past the closed list picker and still lets Enter open it", () => {
  setup();
  const group = menu();
  const picker = group.getByRole("combobox", { name: "Move to" });
  picker.focus();
  fireEvent.keyDown(picker, { key: "ArrowDown" });
  expect(document.activeElement).toBe(group.getByText("Start focus"));
  fireEvent.keyDown(group.getByText("Start focus"), { key: "ArrowUp" });
  expect(document.activeElement).toBe(picker);
  fireEvent.keyDown(picker, { key: "Enter" });
  expect(group.getByRole("listbox")).toBeTruthy();
});

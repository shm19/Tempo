import { ConflictError } from "./api";
import { Confirmations } from "./Feedback";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Editor } from "./Editor";
import { Habits, Daily, Writing } from "./Personal";
import { preference } from "./preference";
import { Settings } from "./Settings";
import { Capture, Tasks } from "./Tasks";
import {
  dayKey,
  taskDraft,
  changeDay,
  shift,
  type Draft,
  type Item,
} from "./model";

const today = "2026-12-14";
const put = vi.fn(async (x: Draft) => ({ ...x, id: 12 }));
const edit = vi.fn();
const base = {
  today,
  put,
  edit,
  items: [],
  help: vi.fn(),
  query: "",
  telegram: false,
  go: vi.fn(),
};
const habit: Item = {
  kind: "habit",
  date: "2026-12-12",
  title: "Play guitar",
  data: { days: [] },
  id: 20,
};
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 14, 12, 0));
});
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});
it("keeps Today shortcuts without a journal prompt or mood buttons", () => {
  render(<Daily {...base} />);
  expect(screen.queryByText("How are you feeling?")).toBeNull();
  expect(screen.queryByLabelText("Great")).toBeNull();
  expect(screen.getByRole("heading", { name: "Habits" })).toBeTruthy();
  expect(screen.queryByText("Activity")).toBeNull();
});
it("opens the existing journal and edits the selected day instead of inserting a duplicate", () => {
  const item: Item = {
    kind: "journal",
    id: 27,
    title: "Journal",
    data: { body: "Walk", mood: 3 },
    date: today,
  };
  render(<Writing {...base} items={[item]} />);
  fireEvent.click(screen.getByText("Open entry"));
  expect(edit).toHaveBeenCalledWith(item);
});
it("tracks days independently and prevents checking before creation", () => {
  render(<Habits {...base} items={[habit]} />);
  fireEvent.click(screen.getByText("Play guitar"));
  expect(
    screen.getByLabelText("Check-in 2026-12-11").hasAttribute("disabled"),
  ).toBe(true);
  fireEvent.click(screen.getByLabelText("Check-in 2026-12-13"));
  const changed = changeDay(habit, "2026-12-13");
  expect(put).toHaveBeenCalledWith(changed);
  expect(changeDay(changed, "2026-12-13")).toEqual(habit);
  expect(shift("2026-01-01", -1)).toBe("2025-12-31");
});
it("saves checklist and dates with a task", async () => {
  render(
    <Editor
      value={taskDraft("Set up", today, "Work")}
      lists={["Work"]}
      put={put}
      remove={vi.fn()}
      close={vi.fn()}
      start={vi.fn()}
    />,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(screen.getByLabelText("Title"));
  fireEvent.click(screen.getByLabelText("Schedule task"));
  fireEvent.click(screen.getByRole("button", { name: "Due date" }));
  fireEvent.click(screen.getByLabelText("Choose deadline"));
  fireEvent.click(
    screen
      .getByRole("dialog", { name: "Choose deadline" })
      .querySelector('button[data-day="2026-12-16"]')!,
  );
  fireEvent.click(screen.getByLabelText("Checklist"));
  fireEvent.change(screen.getByPlaceholderText("Add checklist item"), {
    target: { value: "Read notes" },
  });
  fireEvent.click(screen.getByLabelText("Close editor"));
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          due: "2026-12-16",
          steps: [{ title: "Read notes", done: false }],
        }),
      }),
    ),
  );
});
it("always recognises typed dates, even when it was turned off before", async () => {
  localStorage.setItem("tempo-parse", "off");
  render(<Capture {...base} page="Today" />);
  expect(screen.queryByLabelText("Recognize dates and times")).toBeNull();
  fireEvent.change(screen.getByLabelText("Quick task"), {
    target: { value: "Read tomorrow at 3pm" },
  });
  fireEvent.click(screen.getByLabelText("Add task"));
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Read",
        data: expect.objectContaining({ time: "15:00" }),
      }),
    ),
  );
});
it("keeps list names when turning off reminders", async () => {
  render(
    <Settings
      {...base}
      items={[
        {
          id: 9,
          kind: "settings",
          date: today,
          title: "Config",
          data: { reminder: "20:00", lists: ["Music"] },
        },
      ]}
    />,
  );
  fireEvent.click(screen.getByText("Turn off"));
  expect(screen.queryByText("Save preferences")).toBeNull();
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 9,
        data: expect.objectContaining({ reminder: "", lists: ["Music"] }),
      }),
      true,
    ),
  );
});
it("blocks repeated microphone requests while permission is pending and stops a late stream", async () => {
  const stop = vi.fn();
  let allow!: (x: unknown) => void;
  const getUserMedia = vi.fn(
    () =>
      new Promise((resolve) => {
        allow = resolve;
      }),
  );
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
  const { unmount } = render(
    <Editor
      value={{ kind: "note", title: "Memo", date: today, data: { body: "" } }}
      lists={[]}
      put={put}
      remove={vi.fn()}
      close={vi.fn()}
      start={vi.fn()}
    />,
  );
  const mic = screen.getByRole("button", { name: "Record voice" });
  expect(mic.textContent).toBe("");
  expect(screen.getByLabelText("Attach image").title).toBe("Attach image");
  expect(screen.getByLabelText("Attach audio").title).toBe("Attach audio");
  fireEvent.click(mic);
  fireEvent.click(mic);
  expect(getUserMedia).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Close editor").hasAttribute("disabled")).toBe(
    true,
  );
  unmount();
  allow({ getTracks: () => [{ stop }] });
  await waitFor(() => expect(stop).toHaveBeenCalledTimes(1));
});
it("clicking the empty part of a task starts writing at the end of its description", () => {
  render(
    <Editor
      value={{
        kind: "task",
        title: "Call",
        date: today,
        data: { body: "Draft", list: "Inbox" },
      }}
      lists={["Inbox"]}
      put={vi.fn()}
      remove={vi.fn()}
      close={vi.fn()}
      start={vi.fn()}
    />,
  );
  const box = screen.getByLabelText<HTMLTextAreaElement>("Notes");
  const title = screen.getByDisplayValue("Call");
  title.focus();
  fireEvent.mouseDown(title);
  expect(document.activeElement).toBe(title);
  fireEvent.mouseDown(box.closest("fieldset")!, { button: 2 });
  expect(document.activeElement).toBe(title);
  fireEvent.mouseDown(box.closest("fieldset")!);
  expect(document.activeElement).toBe(box);
  expect(box.selectionStart).toBe(5);
});
it("allows typing during saves and retains text on error", async () => {
  let reject!: (e: Error) => void;
  const deferred = () =>
    new Promise<Item>((_, no) => {
      reject = no;
    });
  render(
    <Editor
      value={{
        kind: "note",
        title: "Memo",
        date: today,
        data: { body: "Draft" },
      }}
      lists={[]}
      put={deferred}
      remove={vi.fn()}
      close={vi.fn()}
      start={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByLabelText("Close editor"));
  expect(screen.getByLabelText("Notes").matches(":disabled")).toBe(false);
  reject(new Error("Conflict"));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByDisplayValue("Draft")).toBeTruthy();
});
it("uses the same default when creating a list and preserves an explicit opt-out", () => {
  const initial = preference([], today);
  expect(initial.data.reminder).toBe("22:00");
  expect(
    preference(
      [
        {
          ...initial,
          id: 1,
          data: { ...initial.data, lists: ["Lab"], reminder: "" },
        },
      ],
      today,
    ).data.reminder,
  ).toBe("");
});
import { Reminder } from "./Reminder";
it("only shows an outstanding reminder for today and allows dismissal", () => {
  const task = { ...taskDraft("Play guitar", today, "Hobbies"), id: 13 };
  task.data.reminder = today + "T00:00";
  const items = [
    task,
    { ...preference([], today), data: { reminder: "" }, id: 4 },
  ];
  render(<Reminder {...base} items={items} />);
  fireEvent.click(screen.getByText("00:00 · Play guitar"));
  expect(edit).toHaveBeenCalledWith(task);
  fireEvent.click(screen.getByLabelText("Dismiss reminder"));
  expect(screen.queryByText("00:00 · Play guitar")).toBeNull();
});

it("retains open schedules and deadlines on Today without moving them", () => {
  const items = [-1, -3, 2, 4].map((n, id) => ({
    ...taskDraft("Task " + id, shift(today, n), "Work"),
    id,
  }));
  items[1].data.done = true;
  items[2].data.due = shift(today, -1);
  render(<Tasks {...base} page="Today" items={items} />);
  expect(screen.getByText("Scheduled Yesterday")).toBeTruthy();
  expect(screen.getByText("Due Yesterday")).toBeTruthy();
  expect(screen.queryByText("Task 1")).toBeNull();
  expect(screen.queryByText("Task 3")).toBeNull();
  expect(items[0].date).toBe(shift(today, -1));
});

it("sorts high first and persists priority from quick capture", async () => {
  const items = [0, 1, 3].map((priority, id) => ({
    ...taskDraft("Rank " + priority, today, "Work"),
    id,
    data: { list: "Work", priority },
  }));
  render(<Tasks {...base} page="Today" items={items} />);
  expect(screen.getAllByText(/^Rank /).map((x) => x.textContent)).toEqual([
    "Rank 3",
    "Rank 1",
    "Rank 0",
  ]);
  cleanup();
  render(<Capture {...base} page="Today" />);
  fireEvent.click(screen.getByRole("combobox", { name: "Priority" }));
  fireEvent.click(screen.getByRole("option", { name: "High" }));
  fireEvent.change(screen.getByLabelText("Quick task"), {
    target: { value: "Urgent" },
  });
  fireEvent.click(screen.getByLabelText("Add task"));
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ priority: 3 }),
      }),
    ),
  );
});

it("combines list and due filters and moves the matching item", () => {
  const items = ["Work", "Career", "Work"].map((list, id) => ({
    ...taskDraft("Choice " + id, shift(today, id - 2), list),
    id,
  }));
  render(<Tasks {...base} page="Tasks" items={items} />);
  fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
  fireEvent.click(screen.getByRole("radio", { name: "Overdue" }));
  fireEvent.click(screen.getByRole("checkbox", { name: /^Work/ }));
  expect(screen.getAllByText(/^Choice /)).toHaveLength(1);
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  fireEvent.click(
    screen.getByRole("combobox", { name: "Move Choice 0 to list" }),
  );
  fireEvent.click(screen.getByRole("option", { name: "Career" }));
  expect(put).toHaveBeenCalledWith(
    expect.objectContaining({
      id: 0,
      data: expect.objectContaining({ list: "Career" }),
    }),
  );
});

it("keeps upcoming filters off the Today page", () => {
  render(<Tasks {...base} page="Today" />);
  fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
  expect(screen.queryByRole("radio", { name: "Next 7 days" })).toBeNull();
  expect(screen.getByRole("radio", { name: "Overdue" })).toBeTruthy();
});

it("lets this browser opt in and out of task reminder sound", () => {
  render(<Settings {...base} />);
  const box = screen.getByRole("switch", { name: "Reminder sound" });
  fireEvent.click(box);
  expect(localStorage.getItem("tempo-chime")).toBe("on");
  fireEvent.click(box);
  expect(localStorage.getItem("tempo-chime")).toBe("off");
});

it("schedules more than one weekday and retains at least one day", async () => {
  render(
    <Editor
      {...base}
      lists={["Work"]}
      value={taskDraft("Walk", today, "Work")}
      close={vi.fn()}
      remove={vi.fn()}
      start={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByLabelText("Schedule task"));
  fireEvent.click(screen.getByRole("button", { name: "Repeat" }));
  fireEvent.click(screen.getByRole("combobox", { name: "Repeat" }));
  fireEvent.click(screen.getByRole("option", { name: /Weekly/ }));
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Mon" }).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByText("Fri"));
  fireEvent.click(screen.getByLabelText("Close editor"));
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ repeat: "weekly", weekdays: [1, 5] }),
      }),
    ),
  );
});

it("counts only eligible days and edits the previous month", () => {
  const old = {
    ...habit,
    date: "2026-11-29",
    data: { days: ["2026-11-30", "2026-12-13"] },
  };
  render(<Habits {...base} items={[old]} />);
  fireEvent.click(screen.getByText("Play guitar"));
  expect(screen.getByText("1 of 14 days")).toBeTruthy();
  expect(
    screen.getByRole<HTMLButtonElement>("button", {
      name: "Check-in 2026-12-15",
    }).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByLabelText("Previous month"));
  expect(screen.getByText("50%")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Check-in 2026-11-30"));
  expect(put).toHaveBeenCalledWith(changeDay(old, "2026-11-30"));
});
it("clamps the next week after midnight to the new day", () => {
  const v = render(<Habits {...base} items={[habit]} />);
  v.rerender(<Habits {...base} today="2026-12-15" items={[habit]} />);
  fireEvent.click(screen.getByLabelText("Next seven days"));
  expect(
    screen.getByLabelText("Play guitar, Tue, Dec 15, not checked in"),
  ).toBeTruthy();
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Next seven days" })
      .disabled,
  ).toBe(true);
});
it("keeps the chosen day visible when two weeks collapse into habit details", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  try {
    const v = render(<Habits {...base} items={[habit]} />);
    const days = () => v.container.querySelectorAll(".hbWeek button");
    expect(days()).toHaveLength(14);
    const first = days()[0];
    fireEvent.click(first);
    fireEvent.click(screen.getByText("Play guitar"));
    expect(days()).toHaveLength(7);
    expect(days()[0].getAttribute("aria-pressed")).toBe("true");
  } finally {
    vi.unstubAllGlobals();
  }
});
it.each(["note", "journal"] as const)(
  "edits a %s beside the list without a modal",
  (kind) => {
    const item = {
      id: 20,
      kind,
      title: "Test",
      date: today,
      data: { body: "First line" },
    };
    render(
      <Writing
        {...base}
        items={[item]}
        active={20}
        details={
          <Editor
            value={item}
            lists={[]}
            put={put}
            remove={vi.fn()}
            close={vi.fn()}
            start={vi.fn()}
          />
        }
      />,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByRole("complementary").querySelector("textarea")?.value,
    ).toBe("First line");
    expect(screen.getByRole("button", { current: true }).textContent).toContain(
      "First line",
    );
  },
);

it("saves a new record once and serializes typing through a slow response", async () => {
  let resolve!: (item: Item & { version: number }) => void;
  const save = vi.fn(async (x: Draft) => ({ ...x, id: 80, version: 2 }));
  save.mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const close = vi.fn();
  render(
    <Editor
      {...base}
      value={taskDraft("", today, "Work")}
      lists={["Work"]}
      put={save}
      remove={vi.fn()}
      close={close}
      start={vi.fn()}
    />,
  );
  const title = screen.getByLabelText("Title");
  fireEvent.change(title, { target: { value: "First" } });
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  fireEvent.change(title, { target: { value: "Final" } });
  fireEvent.click(screen.getByLabelText("Close editor"));
  expect(close).not.toHaveBeenCalled();
  resolve({ ...save.mock.calls[0][0], id: 80, version: 1 });
  await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[1][0]).toMatchObject({
    title: "Final",
    id: 80,
    version: 1,
  });
});
it("commits an untouched manual focus session only on Done", async () => {
  const value: Draft = {
    kind: "focus",
    title: "Focus session",
    date: today,
    data: { time: "08:00", minutes: 25 },
  };
  render(
    <Editor
      {...base}
      value={value}
      lists={["Work"]}
      remove={vi.fn()}
      close={vi.fn()}
      start={vi.fn()}
    />,
  );
  expect(put).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Done"));
  await waitFor(() => expect(put).toHaveBeenCalledWith(value));
});
it("stores and removes a task icon separately from the title", async () => {
  const value = { ...taskDraft("Listen to podcast", today, "Work"), id: 12 };
  render(
    <Editor
      {...base}
      lists={["Work"]}
      value={value}
      close={vi.fn()}
      remove={vi.fn()}
      start={vi.fn()}
    />,
  );
  const pick = (name: string) => {
    fireEvent.click(screen.getByRole("combobox", { name: "Task icon" }));
    fireEvent.click(screen.getByRole("option", { name }));
  };
  pick("Headphones");
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        title: value.title,
        data: expect.objectContaining({ icon: "🎧" }),
      }),
    ),
  );
  pick("Automatic");
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(put.mock.calls[1][0].data.icon).toBeUndefined();
  expect(put.mock.calls[1][0].title).toBe(value.title);
});
it.each(["task", "note", "habit", "focus", "journal"] as const)(
  "protects %s deletion behind a header menu and confirmation",
  async (kind) => {
    const value: Item = {
      id: 11,
      kind,
      date: today,
      title: "Read",
      data: { list: "Work", mood: 4, minutes: 20, time: "10:00" },
    };
    const remove = vi.fn(async () => {});
    const close = vi.fn();
    const { container } = render(
      <Confirmations>
        <Editor
          {...base}
          lists={["Work"]}
          value={value}
          close={close}
          remove={remove}
          start={vi.fn()}
        />
      </Confirmations>,
    );
    const noun =
      kind === "journal"
        ? "journal entry"
        : kind === "focus"
          ? "focus record"
          : kind;
    const menu = () => screen.getByLabelText("More " + noun + " actions");
    expect(menu().closest("header")).toBeTruthy();
    expect(container.querySelector('footer [aria-label="Delete"]')).toBeNull();
    fireEvent.click(menu());
    fireEvent.keyDown(menu(), { key: "Escape" });
    expect(close).not.toHaveBeenCalled();
    expect(screen.queryByText("Delete " + noun)).toBeNull();
    const ask = () => {
      fireEvent.click(menu());
      fireEvent.click(screen.getByText("Delete " + noun));
    };
    ask();
    fireEvent.click(screen.getByText("Cancel"));
    expect(remove).not.toHaveBeenCalled();
    ask();
    fireEvent.click(screen.getByText("Delete"));
    await waitFor(() => expect(remove).toHaveBeenCalledWith(value));
    expect(remove).toHaveBeenCalledTimes(1);
  },
);
it("dates a new task completed before its first autosave", async () => {
  render(
    <Editor
      {...base}
      lists={["Work"]}
      value={taskDraft("Call", "", "Work")}
      close={vi.fn()}
      remove={vi.fn()}
      start={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByLabelText("Task completed"));
  fireEvent.click(screen.getByLabelText("Close editor"));
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({
        date: "",
        data: expect.objectContaining({
          done: true,
          completedOn: dayKey(new Date()),
        }),
      }),
    ),
  );
});
it("prefills a journal template for new days and leaves existing answers intact", () => {
  const template = "What worked?\n\nWhat next?";
  const settings: Item = {
    kind: "settings",
    id: 9,
    date: today,
    title: "Preferences",
    data: { journalTemplate: template },
  };
  const { rerender } = render(<Writing {...base} items={[settings]} />);
  fireEvent.click(screen.getByText("New entry"));
  expect(edit).toHaveBeenCalledWith(
    expect.objectContaining({ kind: "journal", data: { body: template } }),
  );
  const existing: Item = {
    kind: "journal",
    id: 10,
    date: today,
    title: "Answers",
    data: { body: "My day" },
  };
  rerender(<Writing {...base} items={[settings, existing]} />);
  fireEvent.click(screen.getByText("Open entry"));
  expect(edit).toHaveBeenLastCalledWith(existing);
});
it("autosaves journal answers before a mood is selected and updates the same entry", async () => {
  render(
    <Editor
      value={{
        kind: "journal",
        date: today,
        title: "",
        data: { body: "Why?" },
      }}
      lists={[]}
      close={vi.fn()}
      remove={vi.fn()}
      start={vi.fn()}
      put={put}
    />,
  );
  expect(put).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Title").closest("header")).toBeTruthy();
  expect(screen.getByLabelText("Attachments").closest("footer")).toBeTruthy();
  expect(screen.getByLabelText("Date").closest(".formGrid")).toBe(
    screen.getByRole("radiogroup", { name: "Mood" }).closest(".formGrid"),
  );
  fireEvent.change(screen.getByLabelText("Journal text"), {
    target: { value: "Why? Because." },
  });
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("radio", { name: "Good" }));
  await waitFor(() =>
    expect(put).toHaveBeenLastCalledWith(
      expect.objectContaining({
        id: 12,
        data: expect.objectContaining({ body: "Why? Because.", mood: 4 }),
      }),
    ),
  );
});
it("puts the task description before inline steps and never submits a blank row on Enter", async () => {
  const task: Item = {
    ...taskDraft("Read", today, "Work"),
    id: 28,
    data: {
      list: "Work",
      body: "A description",
      steps: [
        { title: "First", done: true },
        { title: "Third", done: false },
      ],
    },
  };
  render(
    <Editor
      {...base}
      lists={["Work"]}
      value={task}
      close={vi.fn()}
      remove={vi.fn()}
      start={vi.fn()}
    />,
  );
  const description = screen.getByPlaceholderText("Description");
  const first = screen.getByLabelText("Step 1");
  expect(
    description.compareDocumentPosition(first) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  fireEvent.keyDown(first, { key: "Enter" });
  expect(document.activeElement).toBe(screen.getByLabelText("Step 2"));
  fireEvent.change(screen.getByLabelText("Step 2"), {
    target: { value: "Second" },
  });
  fireEvent.keyDown(screen.getByLabelText("Step 2"), { key: "Enter" });
  fireEvent.click(screen.getByLabelText("Close editor"));
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls.at(-1)?.[0].data.steps?.map((x) => x.title)).toEqual([
    "First",
    "Second",
    "Third",
  ]);
});
function openTask(data: Item["data"]) {
  render(
    <Editor
      {...base}
      lists={["Work"]}
      value={{ ...taskDraft("Read", today, "Work"), id: 28, data }}
      close={vi.fn()}
      remove={vi.fn()}
      start={vi.fn()}
    />,
  );
  return screen.getByPlaceholderText<HTMLTextAreaElement>("Description");
}
it("turns / on an empty description line into a checklist item", () => {
  const description = openTask({ list: "Work", body: "Buy\n" });
  description.setSelectionRange(4, 4);
  expect(fireEvent.keyDown(description, { key: "/" })).toBe(false);
  expect(description.value).toBe("Buy");
  expect(document.activeElement).toBe(
    screen.getByLabelText("Add checklist item"),
  );
});
it("types / normally next to other text in a description", () => {
  const description = openTask({ list: "Work", body: "1" });
  for (const caret of [0, 1]) {
    description.setSelectionRange(caret, caret);
    expect(fireEvent.keyDown(description, { key: "/" })).toBe(true);
  }
  expect(screen.queryByLabelText("Add checklist item")).toBeNull();
});
it.each(["Backspace", "Delete"])(
  "removes an empty checklist item with one %s",
  (key) => {
    const description = openTask({
      list: "Work",
      steps: [
        { title: "First", done: false },
        { title: "", done: false },
      ],
    });
    fireEvent.keyDown(screen.getByLabelText("Step 1"), { key });
    expect(screen.getByLabelText("Step 2")).toBeTruthy();
    fireEvent.keyDown(screen.getByLabelText("Step 2"), { key });
    expect(screen.queryByLabelText("Step 2")).toBeNull();
    const first = screen.getByLabelText("Step 1");
    expect(document.activeElement).toBe(first);
    expect(screen.queryByLabelText("Add checklist item")).toBeNull();
    fireEvent.keyDown(first, { key: "Enter" });
    const last = screen.getByLabelText("Add checklist item");
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(last, { key });
    expect(screen.queryByLabelText("Add checklist item")).toBeNull();
    expect(document.activeElement).toBe(first);
    fireEvent.change(first, { target: { value: "" } });
    fireEvent.keyDown(first, { key });
    expect(screen.queryByLabelText("Add checklist item")).toBeNull();
    expect(document.activeElement).toBe(description);
  },
);
describe("selecting checklist items", () => {
  const names = () =>
    screen
      .queryAllByLabelText<HTMLInputElement>(/^Step \d/)
      .map((field) => field.value);
  const open = () => {
    openTask({
      list: "Work",
      steps: ["One", "Two", "Three", "Four"].map((title) => ({
        title,
        done: false,
      })),
    });
    screen.getByLabelText("Step 2").focus();
  };
  const press = (key: string, more = {}) =>
    fireEvent.keyDown(document.activeElement!, { key, ...more });
  it("extends with Shift and an arrow, copies and removes the range", () => {
    open();
    press("ArrowDown", { shiftKey: true });
    expect(screen.getByText(/^2 items selected/)).toBeTruthy();
    const setData = vi.fn();
    fireEvent.copy(document.activeElement!, { clipboardData: { setData } });
    expect(setData).toHaveBeenCalledWith("text/plain", "Two\nThree");
    press("Delete");
    expect(names()).toEqual(["One", "Four"]);
    expect(document.activeElement?.tagName).toBe("ASIDE");
  });
  it("closes the checklist when the only item is removed", () => {
    openTask({ list: "Work", steps: [{ title: "One", done: false }] });
    fireEvent.keyDown(screen.getByLabelText("Add checklist item"), {
      key: "Backspace",
    });
    fireEvent.click(screen.getByLabelText("Remove step 1"));
    expect(screen.queryByRole("group", { name: "Checklist items" })).toBeNull();
    fireEvent.click(screen.getByLabelText("Checklist"));
    expect(screen.getByLabelText("Add checklist item")).toBeTruthy();
  });
  it("selects a range with Shift and a click and ticks it together", () => {
    open();
    fireEvent(
      screen.getByLabelText("Step 4"),
      new MouseEvent("pointerdown", { bubbles: true, shiftKey: true }),
    );
    fireEvent.click(screen.getByLabelText("Complete Three"));
    expect(
      ["One", "Two", "Three", "Four"].map(
        (name) =>
          screen.getByLabelText<HTMLInputElement>("Complete " + name).checked,
      ),
    ).toEqual([false, true, true, true]);
  });
  it("selects every item on the second ⌘A and Escape only clears it", () => {
    open();
    const field = document.activeElement as HTMLInputElement;
    field.setSelectionRange(1, 1);
    expect(press("a", { metaKey: true })).toBe(true);
    field.select();
    press("a", { metaKey: true });
    expect(screen.getByText(/^4 items selected/)).toBeTruthy();
    press("Escape");
    expect(screen.queryByText(/selected/)).toBeNull();
    expect(names()).toHaveLength(4);
  });
});
it("puts the cursor in the title of a new task only", () => {
  const editor = (value: Item | Draft) =>
    render(
      <Editor
        lists={["Work"]}
        put={vi.fn()}
        value={value}
        close={vi.fn()}
        remove={vi.fn()}
        start={vi.fn()}
      />,
    );
  const fresh = editor(taskDraft("", today, "Work"));
  expect(document.activeElement).toBe(screen.getByLabelText("Title"));
  fresh.unmount();
  editor({ ...taskDraft("Read", today, "Work"), id: 28 });
  expect(document.activeElement).toBe(screen.getByLabelText("Task details"));
});
it("shows a note indicator only on tasks with description text", () => {
  const tasks = ["Text", "   "].map((body, id) => ({
    ...taskDraft("Task " + id, today, "Work"),
    id: id + 1,
    data: { list: "Work", body },
  }));
  render(<Tasks {...base} items={tasks} page="Today" />);
  expect(screen.getAllByRole("img", { name: "Has note" })).toHaveLength(1);
});
it("retries an open draft after reconnect and preserves both task versions on conflict", async () => {
  const connectivity = vi
    .spyOn(window.navigator, "onLine", "get")
    .mockReturnValue(false);
  try {
    const existing = {
      ...taskDraft("Original", today, "Work"),
      id: 1,
      version: 2,
    };
    const writer = vi
      .fn(async (x: Draft) => ({ ...x, id: 12 }))
      .mockRejectedValueOnce(
        new ConflictError("Another device changed this item"),
      );
    render(
      <Confirmations>
        <Editor
          lists={["Work"]}
          value={existing}
          put={writer}
          close={vi.fn()}
          remove={vi.fn()}
          start={vi.fn()}
        />
      </Confirmations>,
    );
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Local" },
    });
    fireEvent.click(screen.getByLabelText("Close editor"));
    expect(await screen.findByText(/Offline\./)).toBeTruthy();
    expect(writer).not.toHaveBeenCalled();
    connectivity.mockReturnValue(true);
    fireEvent(window, new Event("online"));
    fireEvent.click(await screen.findByText("Save separate task"));
    await waitFor(() => expect(writer).toHaveBeenCalledTimes(2));
    expect(writer.mock.calls[0][0]).toMatchObject({ id: 1, version: 2 });
    expect(writer.mock.calls[1][0]).not.toHaveProperty("id");
    expect(writer.mock.calls[1][0].title).toBe("Local (copy)");
  } finally {
    connectivity.mockRestore();
  }
});

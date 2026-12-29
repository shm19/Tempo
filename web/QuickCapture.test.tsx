import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { App } from "./main";
import { dayKey, shift } from "./model";

const respond = async (url: string, init: RequestInit) => {
  if (init.method === "POST" || init.method === "PUT")
    return Response.json({ ...JSON.parse(String(init.body)), id: 1 });
  return Response.json(url.endsWith("items") ? [] : { telegram: false });
};
const api = vi.fn(respond);
beforeEach(async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.stubGlobal("fetch", api);
  vi.stubGlobal("scrollTo", vi.fn());
  render(<App />);
  await screen.findByLabelText("Add task");
});
afterEach(() => {
  api.mockImplementation(respond);
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
function shortcut(mac = false) {
  return fireEvent.keyDown(window, {
    key: "Enter",
    shiftKey: true,
    metaKey: mac,
    ctrlKey: !mac,
  });
}
it("opens the full dialog from Today and leaves editor shortcuts alone", () => {
  expect(shortcut(true)).toBe(false);
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(screen.getByLabelText("Quick task")).toBeTruthy();
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  fireEvent.click(screen.getByTitle("Calendar"));
  fireEvent.click(screen.getAllByRole("button", { name: /^New task/ })[0]);
  expect(shortcut()).toBe(true);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("keeps refresh with workspace status and clears the task header", async () => {
  expect(screen.queryByText("Schedule")).toBeNull();
  const refresh = screen.getByLabelText("Refresh workspace");
  expect(refresh.closest("nav")?.textContent).toMatch(/Synced · just now/);
  expect(refresh.parentElement?.title).toMatch(/Local workspace|Self-hosted/);
  expect(screen.queryByText("Day overview")).toBeNull();
  expect(screen.queryByLabelText("Quick capture")).toBeNull();
  expect(screen.queryByRole("searchbox")).toBeNull();
  api.mockClear();
  fireEvent.click(refresh);
  await waitFor(() =>
    expect(api.mock.calls.some(([url]) => url.endsWith("items"))).toBe(true),
  );
});
it("keeps keyboard capture available from Journal without a search bar", () => {
  fireEvent.click(screen.getByTitle("Journal"));
  expect(screen.queryByRole("searchbox")).toBeNull();
  shortcut();
  expect(document.activeElement).toBe(screen.getByLabelText("Quick task"));
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("heading", { name: "Journal" })).toBeTruthy();
  expect(api.mock.calls.some(([, init]) => init.method === "POST")).toBe(false);
});
it("stays open on save errors and returns to the calendar after successful submission", async () => {
  fireEvent.click(screen.getByTitle("Calendar"));
  shortcut(true);
  const input = screen.getByLabelText<HTMLInputElement>("Quick task");
  fireEvent.change(input, { target: { value: "Plan a walk" } });
  api.mockResolvedValueOnce(
    Response.json({ error: "Try again" }, { status: 500 }),
  );
  fireEvent.submit(input.form!);
  expect((await screen.findByRole("alert")).textContent).toContain("Try again");
  expect(input.value).toBe("Plan a walk");
  fireEvent.submit(input.form!);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByRole("heading", { name: "Calendar" })).toBeTruthy();
});
it.each([
  ["Work", "Work"],
  ["Tomorrow", "Inbox"],
])("captures from %s into %s", async (open, list) => {
  fireEvent.click(screen.getByRole("button", { name: open }));
  shortcut(true);
  const input = screen.getByLabelText<HTMLInputElement>("Quick task");
  fireEvent.change(input, { target: { value: "Plan a walk" } });
  fireEvent.submit(input.form!);
  await waitFor(() =>
    expect(
      api.mock.calls.some(
        ([, init]) =>
          init.method === "POST" &&
          JSON.parse(String(init.body)).data.list === list,
      ),
    ).toBe(true),
  );
});
it("disables the shortcut when locked", () => {
  fireEvent(window, new Event("locked"));
  expect(shortcut()).toBe(true);
  expect(screen.queryByLabelText("Quick task")).toBeNull();
});
it("does not let a delayed save dismiss a new draft or open a duplicate editor", async () => {
  fireEvent.click(screen.getByTitle("Journal"));
  shortcut();
  let resolve!: (response: Response) => void;
  api.mockImplementationOnce(
    () =>
      new Promise<Response>((done) => {
        resolve = done;
      }),
  );
  const first = screen.getByLabelText<HTMLInputElement>("Quick task");
  fireEvent.change(first, { target: { value: "Read tomorrow at 3pm" } });
  fireEvent.submit(first.form!);
  expect(
    screen.getByRole<HTMLButtonElement>("combobox", { name: "Priority" })
      .disabled,
  ).toBe(true);
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: /Edit/ }).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByLabelText("Close quick capture"));
  expect(screen.getByLabelText("Quick task")).toBe(first);
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(screen.getByLabelText("Quick task")).toBe(first);
  resolve(Response.json({ error: "Offline" }, { status: 503 }));
  expect((await screen.findByRole("alert")).textContent).toContain("Offline");
  expect(first.value).toBe("Read tomorrow at 3pm");
  fireEvent.submit(first.form!);
  await screen.findByText(/Scheduled for/);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("flushes an open pane's unsaved edit when the dialog opens a draft", async () => {
  fireEvent.click(screen.getByTitle("Calendar"));
  shortcut();
  fireEvent.change(screen.getByLabelText("Quick task"), {
    target: { value: "Interview tomorrow at 9am" },
  });
  fireEvent.click(screen.getAllByRole("button", { name: /^New task/ })[0]);
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Current draft" },
  });
  fireEvent.click(screen.getByText("Edit details"));
  expect(await screen.findByDisplayValue("Interview")).toBeTruthy();
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(
    api.mock.calls.some(
      ([, init]) =>
        init.method === "POST" &&
        JSON.parse(String(init.body)).title === "Current draft",
    ),
  ).toBe(true);
  expect(screen.queryByDisplayValue("Current draft")).toBeNull();
});
it("undoes an inline add with the current item version", async () => {
  const field = screen.getByLabelText<HTMLInputElement>("Add task");
  fireEvent.change(field, { target: { value: "Walk" } });
  fireEvent.keyDown(field, { key: "Enter" });
  await screen.findByText(/Added “Walk”/);
  api.mockImplementation(async (url: string, init: RequestInit) =>
    init.method === "DELETE"
      ? Response.json({})
      : Response.json(
          url.endsWith("items")
            ? [
                {
                  id: 1,
                  kind: "task",
                  title: "Walk",
                  date: "",
                  version: 7,
                  data: {},
                },
              ]
            : { telegram: false },
        ),
  );
  fireEvent.click(screen.getByLabelText("Refresh workspace"));
  await waitFor(() => expect(screen.getByText("Walk")).toBeTruthy());
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() =>
    expect(
      api.mock.calls.some(
        ([url, init]) =>
          init.method === "DELETE" && url.endsWith("items/1?version=7"),
      ),
    ).toBe(true),
  );
});
it("announces a successful save and allows dismissing the notice", async () => {
  const field = screen.getByLabelText<HTMLInputElement>("Add task");
  fireEvent.change(field, { target: { value: "Walk" } });
  fireEvent.submit(field.form!);
  const msg = await screen.findByText(/Added “Walk”/);
  expect(msg.closest('[role="status"]')).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Dismiss notification"));
  expect(screen.queryByText(/Added “Walk”/)).toBeNull();
});

it("remembers unfinished captures across dismissals without creating a task", () => {
  fireEvent.click(screen.getByTitle("Journal"));
  shortcut();
  fireEvent.change(screen.getByLabelText("Quick task"), {
    target: { value: "Idea" },
  });
  fireEvent.click(screen.getByLabelText("Close quick capture"));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  shortcut();
  expect(screen.getByDisplayValue("Idea")).toBeTruthy();
  expect(api.mock.calls.some(([, init]) => init.method === "POST")).toBe(false);
});
it("sets and clears list icons by keyboard without renaming the list", async () => {
  const nav = () => screen.getByRole("button", { name: "Work" });
  fireEvent.click(nav());
  const picker = () => screen.getByRole("combobox", { name: "List icon" });
  fireEvent.keyDown(picker(), { key: "ArrowDown" });
  fireEvent.keyDown(picker(), { key: "Home" });
  fireEvent.keyDown(picker(), { key: "Enter" });
  await waitFor(() => expect(nav().textContent).toContain("🎧Work"));
  fireEvent.keyDown(picker(), { key: "ArrowDown" });
  fireEvent.keyDown(picker(), { key: "End" });
  fireEvent.keyDown(picker(), { key: "Enter" });
  await waitFor(() => expect(nav().textContent).not.toContain("🎧"));
  expect(nav().textContent).toContain("Work");
});
it("rejects duplicate names before changing the existing list icon", async () => {
  fireEvent.click(screen.getByLabelText("Create a list"));
  fireEvent.change(screen.getByLabelText("List name"), {
    target: { value: " Work " },
  });
  const icon = screen.getByLabelText("New list icon");
  fireEvent.keyDown(icon, { key: "ArrowDown" });
  fireEvent.keyDown(icon, { key: "Enter" });
  fireEvent.click(screen.getByLabelText("Save list"));
  expect(
    await screen.findByText("A list with this name already exists."),
  ).toBeTruthy();
  expect(api.mock.calls.some(([, init]) => init.method === "POST")).toBe(false);
});
it("reuses a journal saved while reopening the same date", async () => {
  fireEvent.click(screen.getByTitle("Journal"));
  expect(screen.queryByTitle("Notes")).toBeNull();
  fireEvent.click(screen.getByText("New entry"));
  fireEvent.change(screen.getByLabelText("Journal text"), {
    target: { value: "Keep this answer" },
  });
  fireEvent.click(screen.getByText("New entry"));
  await screen.findByText("Open entry");
  expect(screen.getByLabelText<HTMLTextAreaElement>("Journal text").value).toBe(
    "Keep this answer",
  );
  fireEvent.click(screen.getByLabelText("Date"));
  const next = new Date();
  next.setDate(next.getDate() + 1);
  const date = [
    next.getFullYear(),
    String(next.getMonth() + 1).padStart(2, "0"),
    String(next.getDate()).padStart(2, "0"),
  ].join("-");
  const tomorrow = screen
    .getByRole("dialog", { name: "Date" })
    .querySelector('button[aria-label="' + date + '"]');
  if (tomorrow) expect(tomorrow.hasAttribute("disabled")).toBe(true);
});

it("opens grouped title search, restores focus and opens a list from the keyboard", async () => {
  const field = screen.getByLabelText("Add task");
  field.focus();
  expect(
    screen
      .getByRole("navigation")
      .querySelector('[aria-label="Search workspace"]'),
  ).toBeNull();
  fireEvent.keyDown(field, { metaKey: true, key: "k" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(fireEvent.keyDown(field, { metaKey: true, key: "f" })).toBe(false);
  const search = screen.getByLabelText("Search titles and text");
  expect(document.activeElement).toBe(search);
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(document.activeElement).toBe(field);
  fireEvent.keyDown(window, { ctrlKey: true, key: "f" });
  const query = screen.getByLabelText("Search titles and text");
  fireEvent.change(query, { target: { value: "  WORk " } });
  expect(screen.getByRole("option").textContent).toBe("Work");
  fireEvent.keyDown(query, { key: "Enter" });
  expect(await screen.findByRole("heading", { name: "Work" })).toBeTruthy();
});

it("searches saved titles across categories and their text, without activities", async () => {
  const items = ["task", "habit", "journal", "note", "activity"].map(
    (kind, i) => ({
      id: i + 1,
      kind,
      title: "Work " + kind,
      date: "2026-12-12",
      data: { list: "Work", body: "hidden words" },
    }),
  );
  api.mockImplementationOnce(async () => Response.json(items));
  fireEvent.click(screen.getByLabelText("Refresh workspace"));
  await screen.findByTitle("Work");
  fireEvent.click(screen.getByLabelText("Search workspace"));
  const input = screen.getByLabelText("Search titles and text");
  fireEvent.change(input, { target: { value: "hidden words" } });
  expect(screen.getAllByRole("option")).toHaveLength(4);
  fireEvent.change(input, { target: { value: "nowhere" } });
  expect(screen.getByText("No matches")).toBeTruthy();
  expect(document.querySelector(".searchFoot")?.textContent).toBe(
    "↑↓ moveEnter openEsc close",
  );
  fireEvent.change(input, { target: { value: "work" } });
  await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(5));
  expect(screen.queryByText("Work activity")).toBeNull();
  const selected = () =>
    screen.getAllByRole("option").findIndex((o) => o.ariaSelected === "true");
  expect(selected()).toBe(0);
  fireEvent.keyDown(input, { key: "ArrowDown" });
  expect(selected()).toBe(1);
  fireEvent.keyDown(input, { key: "ArrowUp" });
  expect(selected()).toBe(0);
  fireEvent.keyDown(input, { key: "ArrowUp" });
  expect(screen.getByRole("option", { selected: true }).textContent).toContain(
    "Work note",
  );
  fireEvent.keyDown(input, { key: "Enter" });
  expect(await screen.findByDisplayValue("hidden words")).toBeTruthy();
});
const altA = (target: Element | Window = window) =>
  fireEvent.keyDown(target, { key: "å", code: "KeyA", altKey: true });
it("Alt+A focuses the add field on a list page", () => {
  fireEvent.click(screen.getByRole("button", { name: "Work" }));
  (document.activeElement as HTMLElement)?.blur();
  expect(altA()).toBe(false);
  expect(document.activeElement).toBe(screen.getByLabelText("Add task"));
});
it("Alt+A opens Tasks and focuses the field from Calendar", async () => {
  fireEvent.click(screen.getByTitle("Calendar"));
  expect(screen.queryByLabelText("Add task")).toBeNull();
  altA();
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByLabelText("Add task")),
  );
  expect(screen.getByRole("heading", { name: "Tasks" })).toBeTruthy();
});
it("Alt+A is ignored while typing in a field", () => {
  const field = screen.getByLabelText<HTMLInputElement>("Add task");
  fireEvent.click(screen.getByRole("button", { name: "Work" }));
  const other = screen.getByLabelText<HTMLInputElement>("Add task");
  expect(field).toBeTruthy();
  fireEvent.change(other, { target: { value: "x" } });
  expect(altA(other)).toBe(true);
});
const expenseShortcut = (target: Element | Window = window) =>
  fireEvent.keyDown(target, {
    key: "ß",
    code: "KeyS",
    altKey: true,
    metaKey: true,
  });
const expenseDialog = () =>
  within(screen.getByRole("dialog", { name: "Quick expense" }));
const typeExpense = (value: string) =>
  fireEvent.change(expenseDialog().getByLabelText("Expense"), {
    target: { value },
  });
const enterExpense = () =>
  fireEvent.keyDown(expenseDialog().getByLabelText("Expense"), {
    key: "Enter",
  });
it("Cmd+Alt+S opens quick expense over the current page, from a field too", () => {
  expect(expenseShortcut(screen.getByLabelText("Add task"))).toBe(false);
  expect(document.activeElement).toBe(
    expenseDialog().getByLabelText("Expense"),
  );
  expect(screen.queryByRole("heading", { name: "Expenses" })).toBeNull();
});
it("saves a quick expense with its count, day and category, then offers Undo", async () => {
  expenseShortcut();
  typeExpense("5 tuna 250 yesterday ~Transport ");
  expect(expenseDialog().getByRole("status").textContent).toMatch(
    /^tuna · 5 items · 250/,
  );
  expect(
    expenseDialog().getByRole("button", { name: "Date: Yesterday" }),
  ).toBeTruthy();
  enterExpense();
  await screen.findByText(/Added “tuna”/);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
  expect(posted()[0]).toMatchObject({
    kind: "expense",
    title: "tuna",
    date: shift(dayKey(new Date()), -1),
    data: { amount: 25000, category: "Transport", qty: 5 },
  });
});
it("lets the picked day and category win over the typed ones", async () => {
  expenseShortcut();
  typeExpense("taxi 90 yesterday ~Transport ");
  fireEvent.click(expenseDialog().getByRole("button", { name: /^Date: / }));
  fireEvent.click(expenseDialog().getByRole("button", { name: "Today" }));
  fireEvent.click(expenseDialog().getByRole("combobox", { name: "Category" }));
  fireEvent.click(expenseDialog().getByRole("option", { name: "Other" }));
  enterExpense();
  await waitFor(() => expect(posted().length).toBe(1));
  expect(posted()[0]).toMatchObject({
    title: "taxi",
    date: dayKey(new Date()),
    data: { amount: 9000, category: "Other" },
  });
});
it("asks for a price and keeps the text after closing", () => {
  expenseShortcut();
  typeExpense("milk");
  enterExpense();
  expect(expenseDialog().getByRole("alert").textContent).toContain("price");
  expect(posted().length).toBe(0);
  fireEvent.click(screen.getByLabelText("Close quick expense"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expenseShortcut();
  expect(
    expenseDialog().getByLabelText<HTMLInputElement>("Expense").value,
  ).toBe("milk");
});
it("Cmd+Alt+S leaves an open quick capture alone", () => {
  shortcut(true);
  expenseShortcut();
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(screen.queryByLabelText("Add an expense")).toBeNull();
});
it("picks a list with ~ in quick capture without closing it", async () => {
  shortcut(true);
  const input = screen.getByLabelText<HTMLInputElement>("Quick task");
  fireEvent.change(input, { target: { value: "Plan ~ca" } });
  expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
    "Career",
  ]);
  fireEvent.keyDown(input, { key: "Escape" });
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(input.value).toBe("Plan ~ca");
  fireEvent.change(input, { target: { value: "Plan ~car" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(input.value).toBe("Plan ~Career ");
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() =>
    expect(
      api.mock.calls.some(
        ([, init]) =>
          init.method === "POST" &&
          JSON.parse(String(init.body)).title === "Plan" &&
          JSON.parse(String(init.body)).data.list === "Career",
      ),
    ).toBe(true),
  );
});

const choose = (control: string, option: string) => {
  fireEvent.click(screen.getByRole("combobox", { name: control }));
  fireEvent.click(screen.getByRole("option", { name: option }));
};
const posted = () =>
  api.mock.calls
    .filter(([, init]) => init.method === "POST")
    .map(([, init]) => JSON.parse(String(init.body)));

it("lets the list control win over an earlier ~ token", async () => {
  shortcut(true);
  const input = screen.getByLabelText<HTMLInputElement>("Quick task");
  fireEvent.change(input, { target: { value: "Plan ~Career " } });
  choose("Task list", "Soul");
  expect(input.value).toBe("Plan");
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() => expect(posted().length).toBe(1));
  expect(posted()[0].title).toBe("Plan");
  expect(posted()[0].data.list).toBe("Soul");
});

it("lets !None override a default priority and the control win over !", async () => {
  shortcut(true);
  const input = screen.getByLabelText<HTMLInputElement>("Quick task");
  choose("Priority", "High");
  fireEvent.change(input, { target: { value: "Plan !None " } });
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() => expect(posted().length).toBe(1));
  expect(posted()[0].data.priority ?? 0).toBe(0);
  shortcut(true);
  const again = screen.getByLabelText<HTMLInputElement>("Quick task");
  fireEvent.change(again, { target: { value: "Next !Low " } });
  choose("Priority", "Medium");
  expect(again.value).toBe("Next");
});

it("native cancel right after Escape on the token menu keeps quick capture open", () => {
  shortcut(true);
  const input = screen.getByLabelText<HTMLInputElement>("Quick task");
  fireEvent.change(input, { target: { value: "Plan ~" } });
  fireEvent.keyDown(input, { key: "Escape" });
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(screen.getByRole("dialog")).toBeTruthy();
});

const quick = () =>
  within(screen.getByRole("dialog", { name: "Quick capture" }));
const movedDay = /^Date: (?!Today|No date)/;
const pickDay = (label: string) => {
  fireEvent.click(quick().getByRole("button", { name: /^Date: / }));
  fireEvent.click(quick().getByRole("button", { name: label }));
};

it("saves the picked date over a typed one and keeps the typed time", async () => {
  shortcut(true);
  const input = screen.getByLabelText<HTMLInputElement>("Quick task");
  fireEvent.change(input, { target: { value: "Read today at 23:59" } });
  pickDay("Tomorrow");
  expect(quick().getByRole("button", { name: movedDay }).textContent).toContain(
    "23:59",
  );
  fireEvent.submit(input.form!);
  await waitFor(() => expect(posted().length).toBe(1));
  expect(posted()[0]).toMatchObject({
    title: "Read",
    date: shift(dayKey(new Date()), 1),
    data: { time: "23:59" },
  });
});

it("lets a date typed after picking win", async () => {
  shortcut(true);
  const input = screen.getByLabelText<HTMLInputElement>("Quick task");
  pickDay("Tomorrow");
  fireEvent.change(input, { target: { value: "Read today" } });
  fireEvent.submit(input.form!);
  await waitFor(() => expect(posted().length).toBe(1));
  expect(posted()[0].date).toBe(dayKey(new Date()));
});

it("closes only the date picker on Escape and keeps the pick with the draft", () => {
  shortcut(true);
  fireEvent.change(screen.getByLabelText("Quick task"), {
    target: { value: "Idea" },
  });
  pickDay("Tomorrow");
  fireEvent.click(quick().getByRole("button", { name: movedDay }));
  const picker = screen.getByRole("dialog", { name: movedDay });
  fireEvent.keyDown(picker, { key: "Escape" });
  const capture = screen.getByRole("dialog", { name: "Quick capture" });
  fireEvent(capture, new Event("cancel", { cancelable: true }));
  expect(screen.getByRole("dialog", { name: "Quick capture" })).toBe(capture);
  fireEvent.click(screen.getByLabelText("Close quick capture"));
  shortcut(true);
  expect(quick().getByRole("button", { name: movedDay })).toBeTruthy();
});

it("orders the quick capture controls priority, date, list", () => {
  shortcut(true);
  const names = [
    quick().getByRole("combobox", { name: "Priority" }),
    quick().getByRole("button", { name: /^Date: / }),
    quick().getByRole("combobox", { name: "Task list" }),
  ];
  const order = [...document.querySelectorAll(".quickDialog button")];
  expect(names.map((el) => order.indexOf(el as HTMLButtonElement))).toEqual(
    names
      .map((el) => order.indexOf(el as HTMLButtonElement))
      .sort((a, b) => a - b),
  );
});

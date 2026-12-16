import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { App } from "./main";

const api = vi.fn(async (url: string, init: RequestInit) => {
  if (init.method === "POST" || init.method === "PUT")
    return Response.json({ ...JSON.parse(String(init.body)), id: 1 });
  return Response.json(url.endsWith("items") ? [] : { telegram: false });
});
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
  await screen.findByLabelText("Quick task");
});
afterEach(() => {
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
it("focuses the existing draft and leaves editor shortcuts alone", () => {
  const input = screen.getByLabelText("Quick task");
  fireEvent.change(input, { target: { value: "Plan a walk" } });
  expect(shortcut(true)).toBe(false);
  expect(document.activeElement).toBe(input);
  expect(screen.getByDisplayValue("Plan a walk")).toBe(input);
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "New task" }));
  expect(shortcut()).toBe(true);
  expect(document.activeElement).not.toBe(input);
});
it("keeps refresh with workspace status and clears the task header", async () => {
  expect(screen.queryByText("Schedule")).toBeNull();
  const refresh = screen.getByLabelText("Refresh workspace");
  expect(refresh.closest("nav")?.textContent).toMatch(
    /Local workspace|Self-hosted/,
  );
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
it("flushes the current edit before opening another draft", async () => {
  fireEvent.click(screen.getByRole("button", { name: "New task" }));
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Current draft" },
  });
  fireEvent.change(screen.getByLabelText("Quick task"), {
    target: { value: "Interview tomorrow at 9am" },
  });
  fireEvent.click(screen.getByText("Edit"));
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
it("announces a successful save and allows dismissing the notice", async () => {
  const field = screen.getByLabelText<HTMLInputElement>("Quick task");
  fireEvent.change(field, { target: { value: "Walk" } });
  fireEvent.submit(field.form!);
  const msg = await screen.findByText("Task saved");
  expect(msg.closest('[role="status"]')).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Dismiss notification"));
  expect(screen.queryByText("Task saved")).toBeNull();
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
  fireEvent.keyDown(picker(), { key: "Enter" });
  await waitFor(() => expect(nav().textContent).toContain("🎧Work"));
  fireEvent.keyDown(picker(), { key: "Home" });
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
  const field = screen.getByLabelText("Quick task");
  field.focus();
  expect(
    screen
      .getByRole("navigation")
      .querySelector('[aria-label="Search workspace"]'),
  ).toBeNull();
  fireEvent.keyDown(field, { metaKey: true, key: "k" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(fireEvent.keyDown(field, { metaKey: true, key: "f" })).toBe(false);
  const search = screen.getByLabelText("Search titles");
  expect(document.activeElement).toBe(search);
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(document.activeElement).toBe(field);
  fireEvent.keyDown(window, { ctrlKey: true, key: "f" });
  const query = screen.getByLabelText("Search titles");
  fireEvent.change(query, { target: { value: "  WORk " } });
  expect(screen.getByRole("option").textContent).toBe("Work");
  fireEvent.keyDown(query, { key: "Enter" });
  expect(await screen.findByRole("heading", { name: "Work" })).toBeTruthy();
});

it("searches saved titles across categories without exposing body matches or activities", async () => {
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
  const input = screen.getByLabelText("Search titles");
  fireEvent.change(input, { target: { value: "hidden words" } });
  expect(screen.getByText("No matching titles")).toBeTruthy();
  fireEvent.change(input, { target: { value: "work" } });
  await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(5));
  expect(screen.queryByText("Work activity")).toBeNull();
  fireEvent.keyDown(input, { key: "ArrowUp" });
  expect(screen.getByRole("option", { selected: true }).textContent).toContain(
    "Work note",
  );
  fireEvent.keyDown(input, { key: "Enter" });
  expect(await screen.findByDisplayValue("hidden words")).toBeTruthy();
});

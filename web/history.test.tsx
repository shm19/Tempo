import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  act,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ChangedElsewhere, reapply, useHistory } from "./history";
import { App } from "./main";
import { dayKey, type Item } from "./model";

const today = dayKey(new Date());
const task = (id: number, title: string, date = today): Item => ({
  id,
  version: 1,
  kind: "task",
  date,
  title,
  data: { list: "Inbox", done: false },
});
let stored: Item[] = [];
let trash: Item[] = [];
function serve() {
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const [, id] = /items\/(\d+)/.exec(url) ?? [];
    const version = Number(
      new URL(url, "http://x").searchParams.get("version"),
    );
    const conflict = () =>
      Response.json({ error: "Version conflict" }, { status: 409 });
    const current = stored.find((x) => x.id === Number(id));
    if (init.method === "PUT") {
      const sent = JSON.parse(String(init.body)) as Item;
      if (current?.version !== sent.version) return conflict();
      const saved = { ...sent, version: sent.version! + 1 };
      stored = stored.map((x) => (x.id === saved.id ? saved : x));
      return Response.json(saved);
    }
    if (init.method === "DELETE") {
      if (current?.version !== version) return conflict();
      stored = stored.filter((x) => x !== current);
      trash.push(current);
      return Response.json({});
    }
    if (url.includes("/restore")) {
      const back = trash.find((x) => x.id === Number(id));
      if (back?.version !== version) return conflict();
      trash = trash.filter((x) => x !== back);
      stored = [...stored, { ...back, version: back.version! + 1 }];
      return Response.json({});
    }
    return Response.json(url.endsWith("items") ? stored : {});
  });
}
const find = (title: string) => stored.find((x) => x.title === title);
const key = (k: string, more = {}) =>
  fireEvent.keyDown(document.body, { key: k, ...more });
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
  trash = [];
  stored = [task(3, "Three"), task(2, "Two"), task(1, "One")];
  serve();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("undoes and redoes a tick with ⌘Z, even with the checkbox focused", async () => {
  render(<App />);
  const box = await screen.findByLabelText("Complete Two");
  box.focus();
  fireEvent.click(box);
  await waitFor(() => expect(find("Two")?.data.done).toBe(true));
  await waitFor(() =>
    expect(
      screen.getByLabelText<HTMLButtonElement>("Undo last change").disabled,
    ).toBe(false),
  );
  fireEvent.keyDown(document.activeElement!, { key: "z", metaKey: true });
  await waitFor(() => expect(find("Two")?.data.done).toBe(false));
  await screen.findByText(/^Undid the change to “Two”/);
  key("z", { metaKey: true, shiftKey: true });
  await waitFor(() => expect(find("Two")?.data.done).toBe(true));
});
it("leaves ⌘Z to a text field that has text", async () => {
  render(<App />);
  const field = await screen.findByLabelText("Add task");
  fireEvent.change(field, { target: { value: "Half" } });
  expect(fireEvent.keyDown(field, { key: "z", metaKey: true })).toBe(true);
});
it("puts back only what changed and refuses to overwrite a newer edit", () => {
  const before = task(1, "One");
  const after = { ...before, date: "2030-01-01" };
  const renamed = { ...after, title: "Renamed", version: 9 };
  expect(reapply(after, before, renamed)).toMatchObject({
    title: "Renamed",
    date: today,
    version: 9,
  });
  expect(() =>
    reapply(after, before, { ...after, date: "2030-02-02" }),
  ).toThrow(ChangedElsewhere);
});
it("undoes a change after another field was edited elsewhere", async () => {
  render(<App />);
  fireEvent.click(await screen.findByLabelText("Complete Two"));
  await waitFor(() => expect(find("Two")?.data.done).toBe(true));
  stored = stored.map((x) =>
    x.title === "Two" ? { ...x, title: "Second", version: x.version! + 1 } : x,
  );
  fireEvent.click(screen.getByLabelText("Undo last change"));
  await waitFor(() => expect(find("Second")?.data.done).toBe(false));
});
it("forgets one item without losing the rest of its batch", () => {
  const { result } = renderHook(() => useHistory(() => []));
  const moved = (id: number) => ({
    before: task(id, "T"),
    after: task(id, "T", "2030-01-01"),
  });
  act(() => result.current.record([{ after: task(1, "T") }]));
  act(() => result.current.record([moved(1), moved(2)]));
  act(() => result.current.forget(1, true));
  expect(result.current.canUndo).toBe(true);
  act(() => result.current.forget(2));
  expect(result.current.canUndo).toBe(false);
});
it("keeps only deletions when a list changes its name", () => {
  const { result } = renderHook(() => useHistory(() => []));
  act(() => result.current.record([{ after: task(1, "T") }]));
  act(() => result.current.keepDeletions());
  expect(result.current.canUndo).toBe(false);
  act(() => result.current.record([{ before: task(1, "T") }]));
  act(() => result.current.keepDeletions());
  expect(result.current.canUndo).toBe(true);
});

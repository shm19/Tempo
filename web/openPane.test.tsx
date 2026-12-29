import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./main";
import { dayKey, type Item } from "./model";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});
it("ticks the task open in the Calendar pane on top of its unsaved edit", async () => {
  let stored: Item = {
    id: 5,
    version: 1,
    kind: "task",
    date: dayKey(new Date()),
    title: "Rehearse",
    data: { list: "Inbox", done: false, time: "10:00" },
  };
  const conflicts = vi.fn();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    if (init.method !== "PUT")
      return Response.json(url.endsWith("items") ? [stored] : {});
    const sent = JSON.parse(String(init.body)) as Item;
    if (sent.version !== stored.version) {
      conflicts();
      return Response.json({ error: "Version conflict" }, { status: 409 });
    }
    stored = { ...sent, version: sent.version! + 1 };
    return Response.json(stored);
  });
  render(<App />);
  fireEvent.click(await screen.findByTitle("Calendar"));
  fireEvent.click(await screen.findByText("Rehearse"));
  fireEvent.change(await screen.findByLabelText("Title"), {
    target: { value: "Rehearse twice" },
  });
  fireEvent.click(screen.getByLabelText("Complete Rehearse"));
  await waitFor(() => expect(stored.data.done).toBe(true));
  expect(stored.title).toBe("Rehearse twice");
  expect(conflicts).not.toHaveBeenCalled();
  expect(screen.queryByLabelText("Title")).toBeNull();
}, 15000);
it("takes the next repeat off the screen when unticking removed it", async () => {
  const today = dayKey(new Date());
  const task = (id: number, title: string, done: boolean): Item => ({
    id,
    version: 1,
    kind: "task",
    date: today,
    title,
    data: { list: "Inbox", done, time: "10:00", repeat: "daily" },
  });
  let stored = [task(6, "Next copy", false), task(5, "Water plants", true)];
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    if (init.method !== "PUT")
      return Response.json(url.endsWith("items") ? stored : {});
    const sent = JSON.parse(String(init.body)) as Item;
    stored = [{ ...sent, version: 2 }];
    return Response.json(stored[0]);
  });
  render(<App />);
  fireEvent.click(await screen.findByTitle("Calendar"));
  await screen.findByText("Next copy");
  fireEvent.click(screen.getByRole("checkbox", { name: /Water plants/ }));
  await waitFor(() => expect(screen.queryByText("Next copy")).toBeNull());
  expect(stored[0].data.done).toBe(false);
}, 15000);

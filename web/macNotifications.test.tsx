import { wall } from "./clock";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./main";
import { upcomingNotices, type Notice } from "./macNotifications";
import { dayKey, shift, type Item } from "./model";

const today = "2026-12-28";
const item = (id: number, kind: Item["kind"], title: string, data = {}) =>
  ({ id, kind, title, date: today, version: 1, data }) as Item;
const settings = (reminder: string) =>
  item(99, "settings", "Preferences", { reminder });
const at = (items: Item[], now = today + "T10:00") =>
  upcomingNotices(items, today, now).map((n) => n.id + " " + n.at);

it("lists open task reminders that are still ahead", () => {
  expect(
    at([
      settings(""),
      item(1, "task", "Later", { reminder: "2026-12-30T09:00" }),
      item(2, "task", "Now", { reminder: today + "T10:00" }),
      item(3, "task", "Past", { reminder: today + "T09:59" }),
      item(4, "task", "Done", { reminder: today + "T12:00", done: true }),
      item(5, "task", "Far", { reminder: "2027-03-01T09:00" }),
      item(6, "task", "No reminder"),
    ]),
  ).toEqual(["task-2 " + today + "T10:00", "task-1 2026-12-30T09:00"]);
});

it("skips habits that are done or not due that day", () => {
  const habit = item(1, "habit", "Read", {
    habitReminder: "20:00",
    frequency: "weekly",
    weekdays: [1],
    days: [today],
  });
  expect(at([settings(""), habit])).toEqual(["habit-1 2027-01-04T20:00"]);
});

it("reminds about the journal at the saved time on days without an entry", () => {
  const list = at([settings("21:30"), item(1, "journal", "")]);
  expect(list[0]).toBe("journal " + shift(today, 1) + "T21:30");
  expect(list).toHaveLength(13);
  expect(at([])[0]).toBe("journal " + today + "T22:00");
});

it("never schedules more than 60 notices", () => {
  const habits = Array.from({ length: 8 }, (_, i) =>
    item(i + 1, "habit", "H" + i, { habitReminder: "20:00" }),
  );
  expect(at(habits)).toHaveLength(60);
});

const post = vi.fn<(m: { reminders: Notice[] }) => void>();
const mac = window as Window & { webkit?: unknown };
beforeEach(() => {
  mac.webkit = { messageHandlers: { tempoNotify: { postMessage: post } } };
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  delete mac.webkit;
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("sends the list to the Mac app once and opens the clicked task", async () => {
  const tomorrow = shift(dayKey(new Date()), 1);
  const items = [
    item(7, "task", "Call the bank", { reminder: tomorrow + "T09:00" }),
  ];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      Response.json(url.endsWith("items") ? items : { telegram: false }),
    ),
  );
  render(<App />);
  await screen.findByLabelText("Add task");
  expect(post).toHaveBeenCalledTimes(1);
  expect(post.mock.calls[0][0].reminders).toContainEqual({
    id: "task-7",
    at: tomorrow + "T09:00",
    title: "Call the bank",
    body: "Task reminder",
  });
  fireEvent.click(screen.getByLabelText("Refresh workspace"));
  await act(async () => {});
  expect(post).toHaveBeenCalledTimes(1);
  act(() => {
    window.dispatchEvent(new CustomEvent("tempo-open", { detail: "task-7" }));
  });
  expect(await screen.findByDisplayValue("Call the bank")).toBeTruthy();
  act(() => {
    window.dispatchEvent(new CustomEvent("tempo-open", { detail: "journal" }));
  });
  expect(await screen.findByLabelText("Journal text")).toBeTruthy();
});

it.each(["hidden", "editing"])(
  "drops the reminder of a task finished elsewhere while the page is %s",
  async (state) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const tomorrow = shift(dayKey(new Date()), 1);
    const call = item(7, "task", "Call the bank", {
      reminder: tomorrow + "T09:00",
    });
    let items = [call];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        Response.json(url.endsWith("items") ? items : { telegram: false }),
      ),
    );
    render(<App />);
    await screen.findByLabelText("Add task");
    const visibility = vi.spyOn(document, "visibilityState", "get");
    if (state === "hidden") visibility.mockReturnValue("hidden");
    else
      act(() => {
        window.dispatchEvent(
          new CustomEvent("tempo-open", { detail: "task-7" }),
        );
      });
    items = [{ ...call, version: 2, data: { ...call.data, done: true } }];
    await act(() => vi.advanceTimersByTimeAsync(31000));
    const last = post.mock.calls.at(-1)![0].reminders;
    expect(last.some((n) => n.id === "task-7")).toBe(false);
    if (state === "editing")
      expect(screen.getByDisplayValue("Call the bank")).toBeTruthy();
    visibility.mockRestore();
    vi.useRealTimers();
  },
);

it("sends the chosen time zone with every reminder", async () => {
  const zone = "Pacific/Kiritimati";
  const there = wall(undefined, zone).date;
  const items = [
    item(7, "task", "Call the bank", { reminder: there + "T23:59" }),
    item(9, "settings", "Preferences", { reminder: "", timeZone: zone }),
  ];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      Response.json(url.endsWith("items") ? items : { telegram: false }),
    ),
  );
  render(<App />);
  await screen.findByLabelText("Add task");
  const last = post.mock.calls[post.mock.calls.length - 1][0];
  expect(last.reminders).toEqual([
    {
      id: "task-7",
      at: there + "T23:59",
      title: "Call the bank",
      body: "Task reminder",
      zone,
    },
  ]);
});

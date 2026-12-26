import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./main";
import { dayKey, shift, type Item, type SmartList } from "./model";
import { makeCalendar } from "./calendar";
import {
  addDateFor,
  defaultSmartLists,
  getSmartLists,
  todaySmartList,
} from "./smartLists";

const today = dayKey(new Date());
const task = (
  id: number,
  title: string,
  date: string,
  list = "Work",
): Item => ({
  id,
  version: 1,
  kind: "task",
  date,
  title,
  data: { list, done: false },
});
const settings = (smartLists?: SmartList[]): Item => ({
  id: 99,
  version: 1,
  kind: "settings",
  date: today,
  title: "",
  data: {
    reminder: "",
    lists: ["Work"],
    ...(smartLists ? { smartLists } : {}),
  },
});
let db: Item[] = [];
let writes: Item[] = [];
function serve(initial: Item[]) {
  db = initial;
  writes = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string, init?: RequestInit) => {
      if (init?.method === "POST" || init?.method === "PUT") {
        const body = JSON.parse(String(init.body));
        const saved = {
          ...body,
          id: body.id ?? 500 + writes.length,
          version: (body.version ?? 0) + 1,
        };
        db = [saved, ...db.filter((x) => x.id !== saved.id)];
        writes.push(saved);
        return new Response(JSON.stringify(saved));
      }
      return new Response(
        JSON.stringify(path.endsWith("items") ? db : { telegram: false }),
      );
    }),
  );
}
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});
const nav = () => within(screen.getByRole("navigation", { name: "Workspace" }));
const smartSaved = () =>
  (writes.filter((w) => w.kind === "settings").at(-1)?.data.smartLists ??
    []) as SmartList[];
async function start(initial: Item[]) {
  serve(initial);
  render(<App />);
  await screen.findByRole("button", { name: "Collapse sidebar" });
  await waitFor(() =>
    expect(nav().getByLabelText("Create a list")).toBeTruthy(),
  );
}
const menu = (name: string, item: string) => {
  fireEvent.click(nav().getByLabelText("Options for " + name));
  fireEvent.click(screen.getByRole("menuitem", { name: item }));
};
const add = (text: string) => {
  const field = screen.getByLabelText("Add task");
  fireEvent.change(field, { target: { value: text } });
  fireEvent.keyDown(field, { key: "Enter" });
};

it("seeds Tomorrow and Next 7 days with live counts and does not store them", async () => {
  await start([
    task(1, "A", shift(today, 1)),
    task(2, "B", shift(today, 3)),
    task(3, "C", shift(today, 20)),
    settings(),
  ]);
  expect(nav().getByLabelText("Tomorrow").textContent).toContain("1");
  expect(nav().getByLabelText("Next 7 days").textContent).toContain("2");
  expect(writes).toEqual([]);
});

it("opens a smart list with its fixed filter, the user's filter on top, and its add date", async () => {
  await start([
    task(1, "A", shift(today, 1)),
    task(2, "B", shift(today, 1), "Career"),
    task(3, "C", today),
    settings(),
  ]);
  fireEvent.click(nav().getByLabelText("Tomorrow"));
  expect(screen.getAllByRole("heading", { name: "Tomorrow" }).length).toBe(2);
  expect(screen.getByText("A")).toBeTruthy();
  expect(screen.getByText("B")).toBeTruthy();
  expect(screen.queryByText("C")).toBeNull();
  expect(
    screen.getByRole("button", {
      name:
        "Date: " + makeCalendar("gregorian").taskDate(shift(today, 1), today),
    }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: /^Career/ }));
  expect(screen.queryByText("A")).toBeNull();
  expect(screen.getByText("B")).toBeTruthy();
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  fireEvent.click(screen.getByRole("button", { name: "Remove Career" }));
  add("New thing");
  await waitFor(() =>
    expect(
      writes.some((w) => w.kind === "task" && w.date === shift(today, 1)),
    ).toBe(true),
  );
});

it("adds with today's date in Next 7 days", async () => {
  await start([settings()]);
  fireEvent.click(nav().getByLabelText("Next 7 days"));
  expect(
    screen.getByRole("button", {
      name: "Date: " + makeCalendar("gregorian").taskDate(today, today),
    }),
  ).toBeTruthy();
  add("Soon");
  await waitFor(() =>
    expect(writes.some((w) => w.kind === "task" && w.date === today)).toBe(
      true,
    ),
  );
});

it("adds to the single list of the filter", async () => {
  await start([
    settings([
      {
        id: "w",
        name: "Work week",
        icon: "flame",
        filter: { lists: ["Work"], prio: "", due: "", sort: "manual" },
      },
    ]),
  ]);
  fireEvent.click(nav().getByLabelText("Work week"));
  add("Job");
  await waitFor(() => {
    const saved = writes.find((w) => w.kind === "task");
    expect(saved?.data.list).toBe("Work");
  });
});

it("saves a smart list from an active filter and shows it in the sidebar", async () => {
  await start([task(1, "A", shift(today, -1)), settings()]);
  fireEvent.click(nav().getByLabelText("Work"));
  fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
  expect(
    screen.queryByRole("button", { name: /Save as smart list/ }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Overdue" }));
  fireEvent.click(screen.getByRole("button", { name: /Save as smart list/ }));
  fireEvent.change(screen.getByLabelText("Smart list name"), {
    target: { value: "Late stuff" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Icon flame" }));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(nav().getByLabelText("Late stuff")).toBeTruthy());
  const saved = smartSaved();
  expect(saved.map((l) => l.name)).toEqual([
    "Tomorrow",
    "Next 7 days",
    "Late stuff",
  ]);
  expect(saved[2]).toMatchObject({
    icon: "flame",
    filter: { due: "overdue", lists: ["Work"], prio: "", sort: "manual" },
  });
  expect(nav().getByLabelText("Late stuff").textContent).toContain("1");
});

it("refuses a duplicate smart list name", async () => {
  await start([settings()]);
  fireEvent.click(nav().getByLabelText("Work"));
  fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
  fireEvent.click(screen.getByRole("radio", { name: "Overdue" }));
  fireEvent.click(screen.getByRole("button", { name: /Save as smart list/ }));
  fireEvent.change(screen.getByLabelText("Smart list name"), {
    target: { value: "tomorrow" },
  });
  expect(
    (screen.getByRole("button", { name: "Save" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
});

it("renames, moves and deletes with Undo from the row menu", async () => {
  await start([settings()]);
  menu("Tomorrow", "Rename");
  fireEvent.change(screen.getByLabelText("Smart list name"), {
    target: { value: "Next day" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save name" }));
  await waitFor(() => expect(nav().getByLabelText("Next day")).toBeTruthy());
  expect(smartSaved().map((l) => l.name)).toEqual(["Next day", "Next 7 days"]);
  menu("Next day", "Move down");
  await waitFor(() =>
    expect(smartSaved().map((l) => l.name)).toEqual([
      "Next 7 days",
      "Next day",
    ]),
  );
  menu("Next day", "Delete");
  await waitFor(() => expect(nav().queryByLabelText("Next day")).toBeNull());
  expect(smartSaved().map((l) => l.name)).toEqual(["Next 7 days"]);
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(nav().getByLabelText("Next day")).toBeTruthy());
  expect(smartSaved().map((l) => l.name)).toEqual(["Next 7 days", "Next day"]);
});

it("keeps a deleted built-in deleted after a reload", async () => {
  await start([settings()]);
  menu("Tomorrow", "Delete");
  await waitFor(() => expect(nav().queryByLabelText("Tomorrow")).toBeNull());
  cleanup();
  render(<App />);
  await screen.findByRole("button", { name: "Collapse sidebar" });
  await waitFor(() => expect(nav().getByLabelText("Next 7 days")).toBeTruthy());
  expect(nav().queryByLabelText("Tomorrow")).toBeNull();
});

it("edits the saved filter of a smart list", async () => {
  await start([settings()]);
  menu("Tomorrow", "Edit filter");
  const panel = within(
    screen.getByRole("group", { name: "Edit smart list filter" }),
  );
  fireEvent.click(panel.getByRole("radio", { name: "High" }));
  fireEvent.click(panel.getByRole("button", { name: "Save filter" }));
  await waitFor(() => expect(smartSaved()[0].filter.prio).toBe("3"));
  expect(smartSaved()[0].filter.due).toBe("tomorrow");
});

it("has no Save as smart list inside a smart list", async () => {
  await start([settings(defaultSmartLists)]);
  fireEvent.click(nav().getByLabelText("Tomorrow"));
  fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
  fireEvent.click(screen.getByRole("radio", { name: "High" }));
  expect(
    screen.queryByRole("button", { name: /Save as smart list/ }),
  ).toBeNull();
});

it("picks the add date from the saved filter", () => {
  const f = (due: string) => ({ lists: [], prio: "", due, sort: "manual" });
  expect(addDateFor(f("tomorrow"), "2026-12-18")).toBe("2026-12-19");
  expect(addDateFor(f("week"), "2026-12-18")).toBe("2026-12-18");
  expect(addDateFor(f("overdue"), "2026-12-18")).toBe("2026-12-18");
  expect(addDateFor(f("none"), "2026-12-18")).toBe("");
  expect(addDateFor(undefined, "2026-12-18")).toBeUndefined();
});

const saved3: SmartList[] = ["A", "B", "C"].map((name) => ({
  id: name.toLowerCase(),
  name,
  icon: "flame",
  filter: { lists: [], prio: "", due: "", sort: "manual" },
}));

it("names the group after the smart list and the tab title follows it", async () => {
  await start([task(1, "A task", shift(today, 1)), settings()]);
  fireEvent.click(nav().getByLabelText("Tomorrow"));
  expect(screen.queryByText("All tasks")).toBeNull();
  expect(screen.getAllByRole("heading", { name: "Tomorrow" }).length).toBe(2);
  expect(document.title).toBe("Tomorrow · Tempo");
});

it("does not offer Save as smart list on Today", async () => {
  await start([settings()]);
  expect(screen.getByRole("heading", { name: "Today" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
  fireEvent.click(screen.getByRole("radio", { name: "Overdue" }));
  expect(
    screen.queryByRole("button", { name: /Save as smart list/ }),
  ).toBeNull();
});

it("row menu is a real menu: focus, arrows, Escape and outside click", async () => {
  await start([settings(saved3)]);
  fireEvent.click(nav().getByLabelText("Options for B"));
  const items = screen.getAllByRole("menuitem");
  expect(document.activeElement).toBe(items[0]);
  fireEvent.keyDown(items[0], { key: "ArrowDown" });
  expect(document.activeElement).toBe(items[1]);
  fireEvent.keyDown(items[1], { key: "ArrowUp" });
  expect(document.activeElement).toBe(items[0]);
  fireEvent.keyDown(items[0], { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  expect(document.activeElement).toBe(nav().getByLabelText("Options for B"));
  fireEvent.click(nav().getByLabelText("Options for B"));
  expect(screen.getByRole("menu")).toBeTruthy();
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("menu")).toBeNull();
});

it("Undo puts only the deleted row back at its old place", async () => {
  await start([settings(saved3)]);
  menu("B", "Delete");
  await waitFor(() => expect(nav().queryByLabelText("B")).toBeNull());
  menu("C", "Rename");
  fireEvent.change(screen.getByLabelText("Smart list name"), {
    target: { value: "Cee" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save name" }));
  await waitFor(() => expect(nav().getByLabelText("Cee")).toBeTruthy());
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(nav().getByLabelText("B")).toBeTruthy());
  expect(smartSaved().map((l) => l.name)).toEqual(["A", "B", "Cee"]);
});

it("adds with the filter's priority and flags a task outside the view", async () => {
  await start([
    settings([
      {
        id: "p",
        name: "Late high",
        icon: "flame",
        filter: { lists: [], prio: "3", due: "overdue", sort: "manual" },
      },
    ]),
  ]);
  fireEvent.click(nav().getByLabelText("Late high"));
  add("Hidden one");
  await waitFor(() => {
    const saved = writes.find((w) => w.kind === "task");
    expect(saved?.data.priority).toBe(3);
  });
  expect(await screen.findByText(/Scheduled for/)).toBeTruthy();
});

it("injects Today first once, even when saved lists lack or include it", () => {
  const ids = (items: Item[]) => getSmartLists(items).map((l) => l.id);
  expect(ids([settings()])).toEqual(["today", "tomorrow", "week"]);
  expect(ids([settings([defaultSmartLists[0]])])).toEqual([
    "today",
    "tomorrow",
  ]);
  expect(ids([settings([defaultSmartLists[0], todaySmartList])])).toEqual([
    "today",
    "tomorrow",
  ]);
});

it("opens Due today with its tasks when Tasks is clicked, and never stores or edits it", async () => {
  await start([
    task(1, "A", today),
    task(2, "B", shift(today, 1)),
    settings([defaultSmartLists[0]]),
  ]);
  fireEvent.click(nav().getByLabelText("Tasks"));
  expect(nav().getByLabelText("Due today").getAttribute("aria-current")).toBe(
    "page",
  );
  expect(screen.getByText("A")).toBeTruthy();
  expect(screen.queryByText("B")).toBeNull();
  expect(nav().queryByLabelText("Options for Due today")).toBeNull();
  menu("Tomorrow", "Rename");
  fireEvent.change(screen.getByLabelText("Smart list name"), {
    target: { value: "Later" },
  });
  fireEvent.click(screen.getByLabelText("Save name"));
  await waitFor(() =>
    expect(smartSaved().map((l) => l.id)).toEqual(["tomorrow"]),
  );
});

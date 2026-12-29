import { wall } from "./clock";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Confirmations } from "./Feedback";
import { Settings } from "./Settings";
import type { Draft, Item, SmartList } from "./model";
import { defaultSmartLists } from "./smartLists";

const today = "2026-12-14";
const put = vi.fn(
  async (x: Draft | Item) => ({ ...x, id: 9, version: 2 }) as Item,
);
const help = vi.fn();
const settingsItem = (data: Item["data"] = {}): Item => ({
  id: 9,
  version: 1,
  kind: "settings",
  title: "Preferences",
  date: today,
  data: { reminder: "20:00", lists: ["Music"], ...data },
});
const task = (id: number, list: string): Item => ({
  id,
  version: 1,
  kind: "task",
  title: "T" + id,
  date: today,
  data: { list, done: false },
});
const view = (
  items: Item[] = [settingsItem()],
  extra: Partial<Parameters<typeof Settings>[0]> = {},
) =>
  render(
    <Confirmations>
      <Settings
        items={items}
        today={today}
        put={put}
        edit={() => {}}
        help={help}
        go={() => {}}
        telegram={false}
        {...extra}
      />
    </Confirmations>,
  );

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("shows the seven sections with a list that follows the scroll", () => {
  view();
  const nav = within(screen.getByRole("group", { name: "Settings sections" }));
  const names = [
    "Tasks",
    "Calendar & dates",
    "Focus",
    "Reflect",
    "Money",
    "Notifications",
    "Data",
  ];
  expect(nav.getAllByRole("button").map((b) => b.textContent)).toEqual(names);
  const tops: Record<string, number> = {
    "settings-tasks": -500,
    "settings-dates": -300,
    "settings-focus": 20,
    "settings-reflect": 600,
    "settings-money": 900,
    "settings-notify": 1200,
    "settings-data": 1500,
  };
  for (const [id, top] of Object.entries(tops))
    document.getElementById(id)!.getBoundingClientRect = () =>
      ({ top }) as DOMRect;
  fireEvent.scroll(window);
  expect(
    nav.getByRole("button", { name: "Focus" }).getAttribute("aria-current"),
  ).toBe("true");
  expect(
    nav.getByRole("button", { name: "Tasks" }).getAttribute("aria-current"),
  ).toBeNull();
});

it("titles each section with a plain serif heading and a text-only index", () => {
  view();
  const nav = screen.getByRole("group", { name: "Settings sections" });
  expect(nav.querySelector("svg")).toBeNull();
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual([
    "Tasks",
    "Calendar & dates",
    "Focus",
    "Reflect",
    "Money",
    "Notifications",
    "Data",
  ]);
  expect(
    screen.getByRole("button", { name: "Copy ./bin/tempo list task" })
      .textContent,
  ).toBe("Copy");
});

it("uses Tempo's own dropdowns, never a native select", () => {
  const { container } = view();
  expect(container.querySelector("select")).toBeNull();
  for (const name of ["Default list", "Default date", "Default priority"])
    expect(screen.getByRole("combobox", { name })).toBeTruthy();
});

it("keeps saved values and autosaves a changed default", async () => {
  view([
    settingsItem({
      defaultDate: "tomorrow",
      defaultPriority: 2,
      defaultList: "Music",
      breakMinutes: 45,
      journalTemplate: "Gratitude",
    }),
  ]);
  expect(
    screen.getByRole("combobox", { name: "Default date" }).textContent,
  ).toContain("Tomorrow");
  expect(
    screen.getByRole("combobox", { name: "Default list" }).textContent,
  ).toContain("Music");
  expect(
    (screen.getByLabelText("Suggest a break after minutes") as HTMLInputElement)
      .value,
  ).toBe("45");
  expect(
    (screen.getByLabelText("Journal template") as HTMLTextAreaElement).value,
  ).toBe("Gratitude");
  fireEvent.click(screen.getByRole("combobox", { name: "Default date" }));
  fireEvent.click(screen.getByRole("option", { name: "Today" }));
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].data).toMatchObject({
    defaultDate: "today",
    defaultPriority: 2,
    defaultList: "Music",
    breakMinutes: 45,
    journalTemplate: "Gratitude",
    reminder: "20:00",
    lists: ["Music"],
  });
  expect(await screen.findByText("Saved")).toBeTruthy();
});

it("an open Settings page never saves a default list that was renamed", async () => {
  const page = (data: Item["data"]) => (
    <Confirmations>
      <Settings
        items={[settingsItem({ lists: [], ...data })]}
        today={today}
        put={put}
        edit={() => {}}
        help={help}
        go={() => {}}
        telegram={false}
      />
    </Confirmations>
  );
  const { rerender } = render(page({ defaultList: "Work" }));
  const listOrder = [
    { name: "Inbox", slot: 0 },
    { name: "Panto", slot: 4 },
  ];
  rerender(page({ defaultList: "Panto", listOrder }));
  fireEvent.change(screen.getByLabelText("Journal template"), {
    target: { value: "Gratitude" },
  });
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].data.defaultList).toBe("Panto");
});

it("tags browser-only settings and stores them in this browser", () => {
  view();
  expect(screen.getAllByText("This browser")).toHaveLength(3);
  expect(screen.queryByText("Recognize dates and times")).toBeNull();
  fireEvent.change(screen.getByLabelText("Focus length in minutes"), {
    target: { value: "40" },
  });
  fireEvent.change(screen.getByLabelText("Break length in minutes"), {
    target: { value: "10" },
  });
  expect(JSON.parse(localStorage.getItem("tempo.pomo.lengths")!)).toEqual({
    focus: 40,
    rest: 10,
  });
  fireEvent.change(screen.getByLabelText("Focus length in minutes"), {
    target: { value: "999" },
  });
  expect(JSON.parse(localStorage.getItem("tempo.pomo.lengths")!).focus).toBe(
    40,
  );
});

it("shows the calendar preview, week start and switches calendar", async () => {
  view();
  expect(screen.getByText("Monday")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Shamsi" }));
  expect(screen.getByText("Saturday")).toBeTruthy();
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].data.calendar).toBe("shamsi");
});

it("turns the journal reminder off and back on", async () => {
  view();
  fireEvent.click(screen.getByRole("button", { name: "Turn off" }));
  expect(screen.getByRole("button", { name: "Use 22:00" })).toBeTruthy();
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].data.reminder).toBe("");
});

it("links Money to Limits and lists the categories", () => {
  const openLimits = vi.fn();
  view([settingsItem()], { openLimits });
  expect(screen.getByText(/Groceries/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Open Limits/ }));
  expect(openLimits).toHaveBeenCalled();
});

it("rewords Telegram for this Mac and has no old settings layout", () => {
  view();
  expect(screen.getByText(/this Mac's time zone/)).toBeTruthy();
  expect(screen.queryByText(/on your server/)).toBeNull();
  expect(screen.queryByText("Daily rhythm")).toBeNull();
  expect(screen.queryByText("Set 22:00")).toBeNull();
  expect(screen.getByText("Not connected")).toBeTruthy();
  cleanup();
  view([settingsItem()], { telegram: true });
  expect(screen.getByText("Connected")).toBeTruthy();
  expect(screen.getByText("/add Buy coffee")).toBeTruthy();
});

it("shows Data: calendar file, backup and agent commands with copy", async () => {
  const writeText = vi.fn(async () => {});
  Object.assign(navigator, { clipboard: { writeText } });
  view();
  expect(screen.getByRole("button", { name: /Download .ics/ })).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Copy ./bin/tempo list task" }),
  );
  expect(writeText).toHaveBeenCalledWith("./bin/tempo list task");
  await waitFor(() =>
    expect(help).toHaveBeenCalledWith("Copied “./bin/tempo list task”"),
  );
  writeText.mockRejectedValueOnce(new Error("no"));
  fireEvent.click(
    screen.getByRole("button", { name: "Copy ./bin/tempo list task" }),
  );
  await waitFor(() =>
    expect(help).toHaveBeenCalledWith("Could not copy", true),
  );
  expect(screen.getByText(/\.\/bin\/tempo backup/)).toBeTruthy();
  expect(screen.getAllByText(/Tempo folder/).length).toBeGreaterThan(0);
  expect(screen.getByText("./bin/tempo summary " + today)).toBeTruthy();
});

it("lists lists with icon change and New list, and smart lists with the row menu", async () => {
  const newList = vi.fn();
  const changeSmart = vi.fn();
  const openSmart = vi.fn();
  const lists: SmartList[] = defaultSmartLists;
  view([settingsItem(), task(1, "Music"), task(2, "Music")], {
    smartLists: lists,
    newList,
    changeSmart,
    openSmart,
  });
  expect(screen.getByText("2 open")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /New list/ }));
  expect(newList).toHaveBeenCalled();
  fireEvent.click(screen.getByRole("combobox", { name: "Change Music icon" }));
  fireEvent.click(screen.getAllByRole("option")[1]);
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].data.listIcons).toHaveProperty("Music");
  fireEvent.click(screen.getByLabelText("Options for Tomorrow"));
  fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
  expect(changeSmart).toHaveBeenCalledWith(
    [defaultSmartLists[1]],
    "Deleted smart list “Tomorrow”",
    true,
    expect.any(Function),
  );
  const via = changeSmart.mock.calls[0][3];
  await via([defaultSmartLists[1]]);
  expect(put.mock.calls.at(-1)![0].data.smartLists).toEqual([
    defaultSmartLists[1],
  ]);
  expect(await screen.findByText("Saved")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Options for Next 7 days"));
  fireEvent.click(screen.getByRole("menuitem", { name: "Edit filter" }));
  expect(openSmart).toHaveBeenCalledWith("week", true);
  expect(screen.queryByRole("button", { name: /Rename Music/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Delete Music/ })).toBeNull();
});

it("sends autosave, icon and smart-list writes through one queue", async () => {
  let version = 1;
  const strict = vi.fn(async (x: Draft | Item) => {
    const sent = (x as Item).version ?? 0;
    await new Promise((r) => setTimeout(r, 20));
    if (sent !== version) throw new Error("409 conflict");
    version++;
    return { ...x, id: 9, version } as Item;
  });
  view([settingsItem()], { put: strict });
  fireEvent.change(screen.getByLabelText("Journal template"), {
    target: { value: "Gratitude" },
  });
  fireEvent.click(screen.getByRole("combobox", { name: "Change Music icon" }));
  fireEvent.click(screen.getAllByRole("option")[1]);
  await waitFor(
    () => expect(strict.mock.calls.length).toBeGreaterThanOrEqual(2),
    {
      timeout: 3000,
    },
  );
  await new Promise((r) => setTimeout(r, 200));
  expect(help).not.toHaveBeenCalledWith(expect.stringContaining("409"), true);
});

it("highlights the last section at the bottom and the clicked section", () => {
  view();
  const nav = within(screen.getByRole("group", { name: "Settings sections" }));
  fireEvent.click(nav.getByRole("button", { name: "Data" }));
  expect(
    nav.getByRole("button", { name: "Data" }).getAttribute("aria-current"),
  ).toBe("true");
  cleanup();
  view();
  const root = document.documentElement;
  Object.defineProperty(root, "scrollHeight", {
    value: 5000,
    configurable: true,
  });
  Object.defineProperty(window, "scrollY", {
    value: 5000 - window.innerHeight,
    configurable: true,
  });
  fireEvent.scroll(window);
  expect(
    within(screen.getByRole("group", { name: "Settings sections" }))
      .getByRole("button", { name: "Data" })
      .getAttribute("aria-current"),
  ).toBe("true");
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  Object.defineProperty(root, "scrollHeight", { value: 0, configurable: true });
});

it("shows Saved after a browser-only change and has one Settings heading", () => {
  view();
  fireEvent.click(screen.getByRole("switch", { name: "Reminder sound" }));
  expect(screen.getByText("Saved")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Settings" })).toBeNull();
});

it("chooses a time zone, saves it and shows the time there", async () => {
  view();
  const field = screen.getByLabelText("Time zone");
  expect(field.textContent).toContain("Same as this Mac");
  fireEvent.click(field);
  fireEvent.click(screen.getByRole("option", { name: "Tehran · Asia" }));
  expect(document.body.textContent).toContain(
    "It is " + wall(undefined, "Asia/Tehran").time + " there now.",
  );
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].data.timeZone).toBe("Asia/Tehran");
});

it("still opens when this browser does not know the saved time zone", () => {
  view([settingsItem({ timeZone: "Mars/Base" })]);
  expect(screen.getByLabelText("Time zone").textContent).toContain("Base");
});

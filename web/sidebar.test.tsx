import { render, fireEvent, screen, within } from "@testing-library/react";
import { dayKey } from "./model";
import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { App } from "./main";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (path: string) =>
        new Response(
          JSON.stringify(path.endsWith("items") ? [] : { telegram: false }),
        ),
    ),
  );
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
  vi.unstubAllGlobals();
});
it("starts expanded, remembers the compact rail and restores the full sidebar", async () => {
  const first = render(<App />);
  const toggle = await screen.findByRole("button", {
    name: "Collapse sidebar",
  });
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  first.unmount();
  const next = render(<App />);
  const expand = await screen.findByRole("button", { name: "Expand sidebar" });
  const nav = within(screen.getByRole("navigation"));
  expect(nav.getByTitle("Calendar").getAttribute("aria-label")).toBe(
    "Calendar",
  );
  fireEvent.click(nav.getByTitle("Career"));
  expect(screen.getByRole("heading", { name: "Career" })).toBeTruthy();
  expect(next.container.querySelector(".compactNav")).toBeTruthy();
  expect(nav.getByTitle("Career").getAttribute("aria-current")).toBe("page");
  expect(nav.getAllByTitle("Today")[0].getAttribute("aria-describedby")).toBe(
    "nav-Today",
  );
  expect(document.getElementById("nav-Today")?.textContent).toBe("0");
  fireEvent.click(expand);
  expect(next.container.querySelector(".compactNav")).toBeNull();
});
it("Cmd+B toggles the sidebar, from a text field too, and holding it toggles once", async () => {
  const { container } = render(<App />);
  const field = await screen.findByLabelText("Add task");
  field.focus();
  const press = (repeat = false) =>
    fireEvent.keyDown(field, { key: "b", code: "KeyB", metaKey: true, repeat });
  expect(press()).toBe(false);
  expect(container.querySelector(".compactNav")).toBeTruthy();
  press(true);
  expect(container.querySelector(".compactNav")).toBeTruthy();
  expect(document.activeElement).toBe(field);
  press();
  expect(container.querySelector(".compactNav")).toBeNull();
});
it("has no Activity entry or check-in prompt", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 14, 12) });
  render(<App />);
  await screen.findByRole("button", { name: "Collapse sidebar" });
  const nav = within(screen.getByRole("navigation"));
  expect(nav.queryByText("Activity")).toBeNull();
  expect(screen.queryByRole("status")).toBeNull();
});
it("temporarily expands the rail for list creation and keeps the draft on collapse", async () => {
  const { container } = render(<App />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Collapse sidebar" }),
  );
  fireEvent.click(screen.getByLabelText("Create a list"));
  expect(container.querySelector(".compactNav")).toBeNull();
  fireEvent.change(screen.getByLabelText("List name"), {
    target: { value: "Music" },
  });
  fireEvent.click(screen.getByLabelText("Collapse sidebar"));
  expect(container.querySelector(".compactNav")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Create a list"));
  expect(screen.getByDisplayValue("Music")).toBeTruthy();
});
it("orders the nav with lists under Tasks, then Reflect and Money, then Settings", async () => {
  render(<App />);
  const nav = within(
    await screen.findByRole("navigation", { name: "Workspace" }),
  );
  const names = [
    "Today",
    "Tasks",
    "Create a list",
    "Calendar",
    "Focus",
    "Food",
    "Workout",
    "Insights",
    "Journal",
    "Habits",
    "Expenses",
    "Buying list",
    "Spending",
    "Settings",
  ];
  const nodes = names.map((n) =>
    n === "Expenses" ? nav.getByTitle(n) : nav.getAllByLabelText(n)[0],
  );
  nodes.slice(1).forEach((node, i) => {
    expect(
      Boolean(
        nodes[i].compareDocumentPosition(node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
  });
  const toggles = ["Lists", "Reflect", "Money"].map((n) =>
    nav.getByRole("button", { name: n }),
  );
  toggles.forEach((t) => expect(t.getAttribute("aria-expanded")).toBe("true"));
});
const shut = (nav: ReturnType<typeof within>, name: string) =>
  !!nav.getByLabelText(name).closest("[inert]");
const openNav = async () =>
  within(await screen.findByRole("navigation", { name: "Workspace" }));
it("collapses Lists, Reflect and Money, keeps Tasks and remembers it after reload", async () => {
  const first = render(<App />);
  let nav = await openNav();
  fireEvent.click(nav.getByRole("button", { name: "Lists" }));
  fireEvent.click(nav.getByRole("button", { name: "Reflect" }));
  fireEvent.click(nav.getByRole("button", { name: "Money" }));
  expect(shut(nav, "Career")).toBe(true);
  expect(shut(nav, "Create a list")).toBe(true);
  expect(nav.getByLabelText("Tasks")).toBeTruthy();
  expect(shut(nav, "Journal")).toBe(true);
  expect(shut(nav, "Spending")).toBe(true);
  first.unmount();
  render(<App />);
  nav = await openNav();
  for (const n of ["Lists", "Reflect", "Money"])
    expect(
      nav.getByRole("button", { name: n }).getAttribute("aria-expanded"),
    ).toBe("false");
  expect(shut(nav, "Career")).toBe(true);
  fireEvent.click(nav.getByRole("button", { name: "Lists" }));
  fireEvent.click(nav.getByLabelText("Career"));
  expect(nav.getByLabelText("Career").getAttribute("aria-current")).toBe(
    "page",
  );
});
it("points each toggle at its section and lists sit inside the Tasks group", async () => {
  render(<App />);
  const nav = await openNav();
  for (const [n, id] of [
    ["Lists", "nav-lists"],
    ["Reflect", "nav-reflect"],
    ["Money", "nav-money"],
  ]) {
    const toggle = nav.getByRole("button", { name: n });
    expect(toggle.getAttribute("aria-controls")).toBe(id);
    expect(document.getElementById(id)).toBeTruthy();
    expect(toggle.getAttribute("aria-label")).toBe(n === "Lists" ? n : null);
  }
  const group = document.getElementById("nav-lists")!;
  expect(within(group).getByLabelText("Career")).toBeTruthy();
  expect(within(group).getByLabelText("Create a list")).toBeTruthy();
  expect(nav.queryByText("Lists", { selector: ".navLabel span" })).toBeNull();
});
it("marks Tasks as current, without aria-current, when its list is hidden", async () => {
  render(<App />);
  const nav = await openNav();
  fireEvent.click(nav.getByLabelText("Career"));
  const tasks = nav.getByLabelText("Tasks");
  expect(tasks.className).not.toContain("current");
  fireEvent.click(nav.getByRole("button", { name: "Lists" }));
  expect(nav.getByLabelText("Tasks").className).toContain("current");
  expect(nav.getByLabelText("Tasks").getAttribute("aria-current")).toBeNull();
});
it("expands the section of the page being opened", async () => {
  render(<App />);
  const nav = await openNav();
  fireEvent.click(nav.getByRole("button", { name: "Reflect" }));
  fireEvent.click(nav.getByRole("button", { name: "Lists" }));
  expect(shut(nav, "Habits")).toBe(true);
  fireEvent.click(
    within(document.querySelector("main")!).getByRole("button", {
      name: "Open Habits",
    }),
  );
  expect(
    nav.getByRole("button", { name: "Reflect" }).getAttribute("aria-expanded"),
  ).toBe("true");
  expect(nav.getByLabelText("Habits").getAttribute("aria-current")).toBe(
    "page",
  );
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  fireEvent.keyDown(document, { key: "f", metaKey: true });
  fireEvent.change(await screen.findByRole("combobox", { name: /search/i }), {
    target: { value: "Career" },
  });
  fireEvent.click(await screen.findByRole("option", { name: /Career/ }));
  expect(
    nav.getByRole("button", { name: "Lists" }).getAttribute("aria-expanded"),
  ).toBe("true");
});
it("keeps the rail toggles and expands Lists while a task is dragged", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (path: string) =>
        new Response(
          JSON.stringify(
            path.endsWith("items")
              ? [
                  {
                    id: 1,
                    kind: "task",
                    title: "Practice scales",
                    date: dayKey(new Date()),
                    data: { list: "Inbox" },
                  },
                ]
              : { telegram: false },
          ),
        ),
    ),
  );
  render(<App />);
  const nav = await openNav();
  fireEvent.click(nav.getByRole("button", { name: "Collapse sidebar" }));
  for (const n of ["Lists", "Reflect", "Money"])
    expect(nav.getByRole("button", { name: n })).toBeTruthy();
  fireEvent.click(nav.getByLabelText("Tasks"));
  fireEvent.click(nav.getByRole("button", { name: "Lists" }));
  expect(shut(nav, "Career")).toBe(true);
  const row = (await screen.findByText("Practice scales")).closest(
    "[draggable]",
  )!;
  fireEvent.dragStart(row, { dataTransfer: { setData: vi.fn() } });
  expect(shut(nav, "Career")).toBe(false);
  fireEvent.dragOver(nav.getByLabelText("Career"), {
    dataTransfer: { dropEffect: "" },
  });
  expect(nav.getByLabelText("Career").getAttribute("data-destination")).toBe(
    "true",
  );
  fireEvent.dragEnd(row);
  expect(shut(nav, "Career")).toBe(true);
});

it("shows no Add today badge on Expenses", async () => {
  render(<App />);
  const nav = within(await screen.findByRole("navigation"));
  const button = await nav.findByTitle("Expenses");
  expect(button.textContent).toBe("Expenses");
});

it("turns the page on navigation but not on first load, backwards when going up the index", async () => {
  render(<App />);
  const nav = await openNav();
  const main = document.querySelector("main")!;
  expect(main.getAttribute("data-turn")).toBeNull();
  fireEvent.click(nav.getByLabelText("Calendar"));
  expect(main.getAttribute("data-turn")).toBe("a");
  expect(main.getAttribute("data-dir")).toBe("forward");
  fireEvent.click(nav.getAllByLabelText("Today")[0]);
  expect(main.getAttribute("data-turn")).toBe("b");
  expect(main.getAttribute("data-dir")).toBe("back");
  fireEvent.click(nav.getByLabelText("Career"));
  expect(main.getAttribute("data-dir")).toBe("forward");
  fireEvent.click(nav.getByLabelText("Tasks"));
  expect(main.getAttribute("data-dir")).toBe("forward");
  const flip = main.getAttribute("data-turn");
  fireEvent.click(nav.getByLabelText("Tasks"));
  expect(main.getAttribute("data-turn")).toBe(flip);
});

it("shows the open task count on Tasks and the sync time in the status line", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (path: string) =>
        new Response(
          JSON.stringify(
            path.endsWith("items")
              ? [
                  { id: 1, kind: "task", title: "A", data: {} },
                  { id: 2, kind: "task", title: "B", data: { done: true } },
                ]
              : { telegram: false },
          ),
        ),
    ),
  );
  render(<App />);
  const nav = await openNav();
  expect(document.getElementById("nav-Tasks")?.textContent).toBe("1");
  expect(nav.getByLabelText("Tasks").getAttribute("aria-describedby")).toBe(
    "nav-Tasks",
  );
  expect(nav.getByText("Synced · just now")).toBeTruthy();
});

it("shows the Tempo wordmark and the date folio line on Today only", async () => {
  render(<App />);
  const nav = await openNav();
  expect(document.querySelector(".wordmark")?.textContent).toBe("Tempo");
  const folio = document.querySelector("main .folio");
  expect(folio?.textContent).toMatch(/\d/);
  expect(folio?.nextElementSibling?.querySelector("h1")?.textContent).toBe(
    "Today",
  );
  fireEvent.click(nav.getByLabelText("Focus"));
  expect(document.querySelector("main .folio")).toBeNull();
});

it("opens the Due today smart list when Tasks is clicked", async () => {
  render(<App />);
  const nav = await openNav();
  fireEvent.click(nav.getByLabelText("Tasks"));
  expect(nav.getByLabelText("Due today").getAttribute("aria-current")).toBe(
    "page",
  );
  expect(nav.getByLabelText("Today").getAttribute("aria-current")).toBeNull();
  expect(
    screen.getAllByRole("heading", { name: "Due today" }).length,
  ).toBeGreaterThan(0);
});

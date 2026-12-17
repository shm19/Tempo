import { render, fireEvent, screen, within } from "@testing-library/react";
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
  expect(nav.getByTitle("Today").getAttribute("aria-describedby")).toBe(
    "nav-Today",
  );
  expect(document.getElementById("nav-Today")?.textContent).toBe("0");
  fireEvent.click(expand);
  expect(next.container.querySelector(".compactNav")).toBeNull();
});
it("has no Activity entry or check-in prompt", async () => {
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
    "Insights",
    "Journal",
    "Habits",
    "Expenses",
    "Buying list",
    "Spending",
    "Settings",
  ];
  const nodes = names.map((n) =>
    n === "Expenses" ? nav.getByTitle(n) : nav.getByLabelText(n),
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
const openNav = async () =>
  within(await screen.findByRole("navigation", { name: "Workspace" }));
it("collapses Lists, Reflect and Money, keeps Tasks and remembers it after reload", async () => {
  const first = render(<App />);
  let nav = await openNav();
  fireEvent.click(nav.getByRole("button", { name: "Lists" }));
  fireEvent.click(nav.getByRole("button", { name: "Reflect" }));
  fireEvent.click(nav.getByRole("button", { name: "Money" }));
  expect(nav.queryByLabelText("Career")).toBeNull();
  expect(nav.queryByLabelText("Create a list")).toBeNull();
  expect(nav.getByLabelText("Tasks")).toBeTruthy();
  expect(nav.queryByLabelText("Journal")).toBeNull();
  expect(nav.queryByLabelText("Spending")).toBeNull();
  first.unmount();
  render(<App />);
  nav = await openNav();
  for (const n of ["Lists", "Reflect", "Money"])
    expect(
      nav.getByRole("button", { name: n }).getAttribute("aria-expanded"),
    ).toBe("false");
  expect(nav.queryByLabelText("Career")).toBeNull();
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
  expect(nav.queryByLabelText("Habits")).toBeNull();
  fireEvent.click(within(document.querySelector("main")!).getByText("Habits"));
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
                    date: "2000-01-01",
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
  fireEvent.click(nav.getByRole("button", { name: "Lists" }));
  expect(nav.queryByLabelText("Career")).toBeNull();
  fireEvent.click(nav.getByLabelText("Tasks"));
  const row = (await screen.findByText("Practice scales")).closest(
    "[draggable]",
  )!;
  fireEvent.dragStart(row, { dataTransfer: { setData: vi.fn() } });
  expect(nav.getByLabelText("Career")).toBeTruthy();
  fireEvent.dragEnd(row);
  expect(nav.queryByLabelText("Career")).toBeNull();
});
it("labels the Expenses badge as plain text with a screen-reader note", async () => {
  render(<App />);
  const nav = within(await screen.findByRole("navigation"));
  const button = await nav.findByTitle("Expenses");
  const badge = within(button).getByText("Add today");
  expect(badge.closest("button")).toBe(button);
  expect(badge.textContent).toContain(", not added yet");
  expect(badge.getAttribute("role")).toBeNull();
  expect(button.getAttribute("aria-label")).toBeNull();
  expect(button.textContent).toBe("ExpensesAdd today, not added yet");
});

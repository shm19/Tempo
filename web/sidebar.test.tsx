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
it("groups the nav into core, Reflect and Money with Buying list under Money", async () => {
  render(<App />);
  const nav = await screen.findByRole("navigation", { name: "Workspace" });
  const labels = [...nav.querySelectorAll(".navLabel span:first-child")];
  expect(labels.map((x) => x.textContent)).toEqual([
    "Lists",
    "Reflect",
    "Money",
  ]);
  const [lists, reflect, money] = labels;
  const buying = within(nav).getByLabelText("Buying list");
  const after = (a: Element, b: Element) =>
    Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  expect(after(within(nav).getByLabelText("Insights"), lists)).toBe(true);
  expect(after(lists, within(nav).getByLabelText("Journal"))).toBe(true);
  expect(after(within(nav).getByLabelText("Habits"), money)).toBe(true);
  expect(
    after(reflect.parentElement!, within(nav).getByLabelText("Journal")),
  ).toBe(true);
  expect(after(money.parentElement!, buying)).toBe(true);
  expect(after(buying, within(nav).getByLabelText("Settings"))).toBe(true);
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

import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Spending } from "./Spending";
import { Confirmations } from "./Feedback";
import type { Item } from "./model";

afterEach(cleanup);
const today = "2026-12-17";
let id = 0;
const expense = (
  title: string,
  date: string,
  amount: number,
  category = "Groceries",
): Item => ({
  id: ++id,
  version: 1,
  kind: "expense",
  title,
  date,
  data: { amount, category },
});
const prefs: Item = {
  id: 500,
  version: 1,
  kind: "settings",
  title: "Preferences",
  date: today,
  data: {
    reminder: "",
    expenseCategories: [
      { name: "Groceries", icon: "🛒", limit: 10000 },
      { name: "Eating out", icon: "🍽️" },
      { name: "Bills", icon: "🧾", limit: 5000, warnAt: 50 },
      { name: "Other", icon: "📦" },
    ],
  },
};
const items = () => [
  prefs,
  expense("Pizza", "2026-10-10", 4000, "Eating out"),
  expense("Lunch", "2026-11-10", 6000, "Eating out"),
  expense("Shop", "2026-11-12", 2000),
  expense("Lunch", "2026-12-03", 3000, "Eating out"),
  expense("Shop", "2026-12-12", 8500),
  expense("Power", "2026-12-12", 6000, "Bills"),
];
function setup(initialMonth?: string, extra: Item[] = []) {
  render(
    <Confirmations>
      <Spending
        items={[...items(), ...extra]}
        today={today}
        put={vi.fn()}
        help={vi.fn()}
        menuButton={null}
        initialMonth={initialMonth}
      />
    </Confirmations>,
  );
}
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const text = () => document.body.textContent ?? "";

it("switches between Overview, By category and Trends", () => {
  setup();
  expect(screen.getByRole("heading", { name: "Last 6 months" })).toBeTruthy();
  expect(text()).toContain("Spent this month");
  expect(screen.getByLabelText(/December 2026 so far, spent 175/)).toBeTruthy();
  click("By category");
  expect(screen.getByRole("heading", { name: /By category/ })).toBeTruthy();
  click("Trends");
  expect(screen.getByRole("heading", { name: /last 6 months/ })).toBeTruthy();
  click("Overview");
  expect(screen.getByRole("heading", { name: "Last 6 months" })).toBeTruthy();
});

it("shares the chosen month across every tab", () => {
  setup();
  click("Previous month");
  expect(text()).toContain("Spent in November 2026");
  click("By category");
  expect(screen.getByRole("heading", { name: /November 2026/ })).toBeTruthy();
  expect(text()).toContain("20");
  expect(text()).not.toContain("Power");
  click("Trends");
  expect(text()).toContain("Spent 60 in November 2026");
  click("Next month");
  expect(text()).toContain("On pace for");
});

it("shows limit status, percent and share per category", () => {
  setup();
  click("By category");
  expect(text()).toContain("Near limit · 85% of 100");
  expect(text()).toContain("Over limit · 120% of 50");
  expect(text()).toContain("49% of the month · 1 expense");
});

it("states the on-pace verdict for the default category", () => {
  setup();
  click("Trends");
  expect(
    screen
      .getByRole("button", { name: "Eating out" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(text()).toContain(
    "On pace for 54.71 this month, 9% above your average.",
  );
  click("All");
  expect(text()).toContain("Each category by month");
});

it("opens Trends for a category clicked in By category", () => {
  setup();
  click("By category");
  click(/Bills/);
  expect(
    screen.getByRole("heading", { name: /Bills · last 6 months/ }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Bills" }).getAttribute("aria-pressed"),
  ).toBe("true");
});

it("opens the Limits screen and returns to Spending", () => {
  setup();
  click("Limits");
  expect(screen.getByRole("heading", { name: "Limits" })).toBeTruthy();
  click("Spending");
  expect(screen.getByRole("heading", { name: "Spending" })).toBeTruthy();
});

it("keeps the window on today's month while a past month is selected", () => {
  setup();
  click("Previous month");
  const bars = screen.getAllByRole("button", { name: /, spent / });
  expect(bars).toHaveLength(6);
  expect(bars[5].getAttribute("aria-label")).toMatch(/^December 2026 so far/);
  expect(bars[5].getAttribute("aria-pressed")).toBe("false");
  expect(bars[4].getAttribute("aria-pressed")).toBe("true");
  expect(bars[4].getAttribute("aria-label")).toMatch(/^November 2026,/);
});

it("leaves future months out of the choices and charts", () => {
  setup(undefined, [expense("Later", "2027-01-05", 70000)]);
  expect(
    (screen.getByRole("button", { name: "Next month" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  expect(screen.queryByLabelText(/January 2027/)).toBeNull();
  expect(text()).not.toContain("700");
});

it("opens on the month it was given, but never a future one", () => {
  setup("2026-11");
  expect(text()).toContain("Spent in November 2026");
  cleanup();
  setup("2027-03");
  expect(text()).toContain("Spent this month");
});

it("labels bars and charts for assistive tech", () => {
  setup();
  expect(
    screen.getByRole("group", { name: "Spending by month, last 6 months" }),
  ).toBeTruthy();
  click("Trends");
  expect(
    screen.getByRole("group", {
      name: "Eating out spending by month, last 6 months",
    }),
  ).toBeTruthy();
  expect(
    screen.getByLabelText(/^Eating out, December 2026 so far/),
  ).toBeTruthy();
  expect(text()).toContain("Average 50");
  expect(text()).toContain("On pace 54.71");
});

it("gives the Buying list legend swatch its own colour", () => {
  setup();
  expect(document.querySelector(".spLegend i.buying")).not.toBeNull();
  expect(document.querySelector(".spLegend .buying i")).toBeNull();
});

it("matches the mockup extras on each tab", () => {
  setup();
  expect(text()).toContain("Expenses and Buying list purchases together");
  expect(
    screen.getByRole("heading", { name: "Top descriptions" }),
  ).toBeTruthy();
  expect(text()).toContain("Shop");
  click("By category");
  expect(text()).toContain("+60 · new vs");
  click("Trends");
  click("Bills");
  expect(text()).toContain("Limit");
  expect(document.querySelector(".spBars b.over")).not.toBeNull();
  expect(document.querySelector(".spBars em")).not.toBeNull();
  click("All");
  expect(
    screen.getByRole("heading", { name: "Each category by month" }),
  ).toBeTruthy();
  expect(document.querySelectorAll(".spSpark").length).toBe(3);
  expect(text()).toContain("pace ");
  click("Eating out");
  expect(
    screen.getByRole("heading", { name: /Eating out · last 6/ }),
  ).toBeTruthy();
});

it("calls a month within five percent of the average about the average", () => {
  render(
    <Confirmations>
      <Spending
        items={[
          prefs,
          expense("a", "2026-11-03", 3100, "Eating out"),
          expense("b", "2026-12-03", 1700, "Eating out"),
        ]}
        today={today}
        put={vi.fn()}
        help={vi.fn()}
        menuButton={null}
      />
    </Confirmations>,
  );
  click("Trends");
  expect(text()).toContain("On pace for 31 this month, about your average.");
});

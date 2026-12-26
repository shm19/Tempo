import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { Spending } from "./Spending";
import { niceScale } from "./SpendingParts";
import { CalendarProvider } from "./CalendarContext";
import { shamsiCalendar } from "./calendar";
import { Confirmations } from "./Feedback";
import type { Item } from "./model";
import type { Order } from "./purchases";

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
function setup(extra: Item[] = []) {
  render(
    <Confirmations>
      <Spending
        items={[...items(), ...extra]}
        today={today}
        put={vi.fn()}
        help={vi.fn()}
        menuButton={null}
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
  setup([expense("Later", "2027-01-05", 70000)]);
  expect(
    (screen.getByRole("button", { name: "Next month" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  expect(screen.queryByLabelText(/January 2027/)).toBeNull();
  expect(text()).not.toContain("700");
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

it("matches the mockup extras on each tab", () => {
  setup();
  expect(text()).not.toContain("Buying list purchases");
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

const purchase = (payments: Order["data"]["payments"]): Order => ({
  id: ++id,
  version: 1,
  kind: "purchase",
  title: "Milk",
  date: today,
  data: {
    productId: "milk",
    category: "Groceries",
    quantity: 20,
    priority: 0,
    payments,
  },
});
const milk = (count: number) =>
  purchase(
    Array.from({ length: count }, (_, i) => ({
      date: "2026-12-" + String(10 + i).padStart(2, "0"),
      qty: 1,
      unit: 100 + i * 10,
    })),
  );

it("shows the Weekly split by category over expenses and Buying list purchases", () => {
  setup([
    expense("Cab", "2026-12-15", 1200, "Transport"),
    purchase([{ date: "2026-12-16", qty: 2, unit: 250 }]),
  ]);
  click("Weekly");
  expect(
    screen.getByRole("heading", { name: /This week · Dec 14 – Dec 20/ }),
  ).toBeTruthy();
  const days = screen.getByRole("group", { name: "Spending by day" });
  expect(
    within(days).getByRole("img", { name: /Dec 15, spent 12, Transport 12/ }),
  ).toBeTruthy();
  expect(
    within(days).getByRole("img", { name: /Dec 16, spent 5, Groceries 5/ }),
  ).toBeTruthy();
  expect(document.querySelector(".spVerdict")?.textContent).toContain("17");
  for (let i = 0; i < 3; i++) click("Previous week");
  expect(screen.getByText("Nothing spent this week.")).toBeTruthy();
});

it("merges an item across expenses and the Buying list with six monthly bars", () => {
  setup([
    expense("milk", "2026-12-03", 300),
    expense(" MILK ", "2026-11-05", 200),
    milk(1),
  ]);
  click("By item");
  const row = [...document.querySelectorAll(".itemRow")].find((r) =>
    r.textContent?.includes("Milk"),
  ) as HTMLElement;
  expect(row.textContent).toContain("3×");
  fireEvent.click(row);
  expect(screen.getByRole("heading", { name: "Milk" })).toBeTruthy();
  expect(text()).not.toContain("On the Buying list");
  const bars = screen.getAllByRole("button", {
    name: /Milk spending|, spent /,
  });
  const labels = bars.map((b) => b.getAttribute("aria-label"));
  expect(labels.some((l) => /^November 2026, spent 2$/.test(l ?? ""))).toBe(
    true,
  );
  expect(
    labels.some((l) => /^December 2026 so far, spent 4$/.test(l ?? "")),
  ).toBe(true);
});

it("shows the unit-price chart from the sixth purchase with a unit price and a hint before", () => {
  setup([milk(5)]);
  click("By item");
  expect(
    screen.getByText(
      /appears from the sixth purchase with a unit price \(5 so far\)/,
    ),
  ).toBeTruthy();
  expect(screen.queryByText("Unit price over time")).toBeNull();
  cleanup();
  setup([milk(6)]);
  click("By item");
  expect(screen.getByText("Unit price over time")).toBeTruthy();
});

it("divides an item's total by the number of items bought", () => {
  const tuna = expense("tuna", "2026-12-03", 169600);
  const plain = expense("tuna", "2026-12-04", 30400);
  setup([{ ...tuna, data: { ...tuna.data, qty: 7 } }, plain]);
  click("By item");
  const text = document.querySelector(".itemCols")!.textContent;
  expect(text).toContain("8 × 250");
  expect(text).toContain("Price per item2508 items in 2 purchases");
});

it("keeps the amount paid when it does not divide evenly", () => {
  const tuna = expense("tuna", "2026-12-03", 1000);
  setup(
    Array.from({ length: 6 }, (_, i) => ({
      ...tuna,
      id: 900 + i,
      date: "2026-12-0" + (i + 1),
      data: { ...tuna.data, qty: i ? 3 : 4 },
    })),
  );
  click("By item");
  const text = document.querySelector(".itemCols")!.textContent;
  expect(text).toContain("3 × ≈3.33 = 10");
  expect(text).toContain("4 × 2.50 = 10");
  expect(text).not.toContain("9.99");
});

it("searches items case-insensitively", () => {
  setup([expense("Coffee", "2026-12-03", 300, "Eating out"), milk(1)]);
  click("By item");
  fireEvent.change(screen.getByLabelText("Search items"), {
    target: { value: " COF" },
  });
  expect(document.querySelectorAll(".itemList .itemRow")).toHaveLength(1);
});

it("labels By item months with the Shamsi calendar", () => {
  render(
    <CalendarProvider system="shamsi">
      <Confirmations>
        <Spending
          items={[prefs, expense("Tea", "2026-12-10", 400)]}
          today={today}
          put={vi.fn()}
          help={vi.fn()}
          menuButton={null}
        />
      </Confirmations>
    </CalendarProvider>,
  );
  click("By item");
  const name = shamsiCalendar.monthLabel(shamsiCalendar.monthKey(today));
  expect(
    screen.getByRole("button", { name: new RegExp("^" + name + " so far") }),
  ).toBeTruthy();
});

const heading = () => document.querySelector(".weekNav h3")?.textContent;
const monthText = () =>
  screen.getByRole("combobox", { name: "Month" }).textContent;

it("anchors Weekly on the last week that starts inside a past month", () => {
  setup();
  click("Weekly");
  click("Previous month");
  expect(heading()).toBe("Week of Nov 30 · Nov 30 – Dec 6");
  expect(
    screen.getByRole("img", { name: /Dec 3, spent 30, Eating out 30/ }),
  ).toBeTruthy();
});

it("moves the month picker with the week arrows and keeps the chosen week", () => {
  setup();
  click("Weekly");
  for (let i = 0; i < 3; i++) click("Previous week");
  expect(heading()).toBe("Week of Nov 23 · Nov 23 – Nov 29");
  expect(monthText()).toContain("November 2026");
  click("Next week");
  expect(heading()).toBe("Week of Nov 30 · Nov 30 – Dec 6");
  expect(monthText()).toContain("November 2026");
});

it("shows a week that crosses the new year with both months' rows", () => {
  setup([
    expense("Late", "2025-12-30", 700, "Bills"),
    expense("Early", "2026-01-02", 900, "Bills"),
  ]);
  click("Weekly");
  fireEvent.click(screen.getByRole("combobox", { name: "Month" }));
  fireEvent.click(screen.getByRole("option", { name: "January 2026" }));
  expect(heading()).toBe("Week of Jan 26 · Jan 26 – Feb 1");
  for (let i = 0; i < 4; i++) click("Previous week");
  expect(heading()).toBe("Week of Dec 29 · Dec 29 – Jan 4");
  expect(monthText()).toContain("December 2025");
  expect(
    screen.getByRole("img", { name: /Dec 30, spent 7, Bills 7/ }),
  ).toBeTruthy();
  expect(
    screen.getByRole("img", { name: /Jan 2, spent 9, Bills 9/ }),
  ).toBeTruthy();
});

it("searches items by category and sorts them", () => {
  setup([expense("Coffee", "2026-12-03", 300, "Eating out"), milk(1)]);
  click("By item");
  fireEvent.change(screen.getByLabelText("Search items"), {
    target: { value: "eating" },
  });
  const names = () =>
    [...document.querySelectorAll(".itemRow bdi")].map((n) => n.textContent);
  expect(names()).toEqual(["Lunch", "Pizza", "Coffee"]);
  fireEvent.change(screen.getByLabelText("Search items"), {
    target: { value: "" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Spent" }));
  expect(names()[0]).toBe("Shop");
  fireEvent.click(screen.getByRole("button", { name: "Recent" }));
  expect(names()[0]).toBe("Shop");
});

it("lists an item's purchases and opens the order or expense", () => {
  const openOrder = vi.fn(),
    openExpense = vi.fn();
  const bought = milk(1);
  const tea = expense("milk", "2026-12-03", 300);
  render(
    <Confirmations>
      <Spending
        items={[prefs, tea, bought]}
        today={today}
        put={vi.fn()}
        help={vi.fn()}
        menuButton={null}
        initialItem="p:milk"
        openOrder={openOrder}
        openExpense={openExpense}
      />
    </Confirmations>,
  );
  expect(screen.getByRole("heading", { name: "Milk" })).toBeTruthy();
  const list = within(
    screen.getByRole("heading", { name: "Purchases" }).closest("section")!,
  );
  fireEvent.click(list.getAllByRole("button")[0]!);
  expect(openOrder).toHaveBeenCalledWith(bought.id);
  fireEvent.click(list.getAllByRole("button")[1]!);
  expect(openExpense).toHaveBeenCalledWith(tea.id);
});

it("shows at most four unit-price labels and the year only when it changes", () => {
  const dates = [
    "2025-03-01",
    "2025-08-10",
    "2025-12-20",
    "2026-02-02",
    "2026-04-04",
    "2026-06-06",
  ];
  setup([
    purchase(dates.map((date, i) => ({ date, qty: 1, unit: 100 + i * 10 }))),
  ]);
  click("By item");
  const labels = [...document.querySelectorAll(".pi-label")].map(
    (n) => n.textContent ?? "",
  );
  expect(labels.length).toBeLessThanOrEqual(4);
  expect(labels[0]).toMatch(/2025/);
  const years = labels.map((l) => /(\d{4})/.exec(l)?.[1]);
  years.slice(1).forEach((y, i) => {
    const before = years
      .slice(0, i + 1)
      .filter(Boolean)
      .at(-1);
    expect(!!y).toBe(!!y && y !== before);
  });
});

it("fits the chart scale above the largest value with a few round gridlines", () => {
  for (const peak of [1, 99, 4460, 18000, 82250, 123456]) {
    const { top, ticks } = niceScale(peak);
    expect(top).toBeGreaterThanOrEqual(peak);
    expect(ticks[0]).toBe(0);
    expect(ticks[ticks.length - 1]).toBe(top);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    expect(ticks.length).toBeLessThanOrEqual(7);
    expect(new Set(ticks).size).toBe(ticks.length);
  }
  for (const peak of [1000, 1100, 1250]) {
    const { top, ticks } = niceScale(peak);
    ticks.forEach((t, i) => expect(t).toBe((top * i) / (ticks.length - 1)));
    expect(Number.isInteger(ticks[1])).toBe(true);
  }
  expect(niceScale(0)).toEqual({ top: 1, ticks: [0] });
  expect(niceScale(-500)).toEqual({ top: 1, ticks: [0] });
  expect(niceScale(82250)).toEqual({
    top: 100000,
    ticks: [0, 20000, 40000, 60000, 80000, 100000],
  });
});

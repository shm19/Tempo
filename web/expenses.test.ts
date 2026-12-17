import { expect, it } from "vitest";
import {
  byDay,
  clearNoSpend,
  categoryTotals,
  comparison,
  coverage,
  dayLabel,
  defaultCategories,
  expenseRows,
  guessCategory,
  groupCategory,
  inMonth,
  keywordsOf,
  limitState,
  markNoSpend,
  matches,
  parseQuickAdd,
  spendingReminderOf,
  todayDone,
  topDescriptions,
  total,
  trend,
  verdict,
} from "./expenseData";
import type { ExpenseCategory, Item } from "./model";
import type { Order } from "./purchases";

const today = "2026-12-17";
let id = 0;
const expense = (
  title: string,
  date: string,
  amount: number,
  category = "Groceries",
  note?: string,
): Item => ({
  id: ++id,
  version: 1,
  kind: "expense",
  title,
  date,
  data: { amount, category, note },
});
const order = (
  group: string,
  payments: { date: string; qty: number; unit: number }[],
): Order => ({
  id: ++id,
  version: 1,
  kind: "purchase",
  title: "Milk",
  date: today,
  data: {
    productId: "milk",
    group,
    quantity: 10,
    priority: 0,
    icon: "🥛",
    payments,
  },
});
const ledger = (...items: Item[]) => expenseRows(items, defaultCategories);

it("totals a month and groups its categories", () => {
  const rows = ledger(
    expense("Bakery", "2026-12-03", 1250, "Eating out"),
    expense("Shop", "2026-12-10", 4460),
    expense("Old", "2026-11-30", 999),
  );
  expect(total(inMonth(rows, "2026-12"))).toBe(5710);
  const totals = categoryTotals(inMonth(rows, "2026-12"), defaultCategories);
  expect(totals.find((c) => c.name === "Eating out")?.total).toBe(1250);
  expect(totals.find((c) => c.name === "Groceries")?.total).toBe(4460);
  expect(totals).toHaveLength(defaultCategories.length);
});

it("compares the same days of both months while the month runs", () => {
  const rows = ledger(
    expense("a", "2026-11-10", 100),
    expense("b", "2026-11-20", 500),
    expense("c", "2026-12-05", 200),
    expense("d", "2026-12-17", 100),
    expense("e", "2026-10-05", 50),
  );
  expect(comparison(rows, "2026-12", today)).toMatchObject({
    now: 300,
    before: 100,
    percent: 200,
    current: true,
    previous: "2026-11",
  });
  expect(comparison(rows, "2026-11", today)).toMatchObject({
    now: 600,
    before: 50,
    percent: 1100,
    current: false,
  });
  expect(comparison(rows, "2026-10", today).percent).toBeUndefined();
});

it("counts days covered and the daily average", () => {
  expect(coverage("2026-12", today, 5100)).toEqual({
    days: 17,
    length: 31,
    left: 14,
    perDay: 300,
    current: true,
  });
  expect(coverage("2026-02", today, 2800)).toMatchObject({
    days: 28,
    length: 28,
    left: 0,
    perDay: 100,
    current: false,
  });
});

it("parses quick add with a leading amount and a category by name", () => {
  expect(parseQuickAdd("44.60 groceries", defaultCategories)).toEqual({
    amount: 4460,
    description: "groceries",
    category: "Groceries",
  });
  expect(parseQuickAdd("12 parents gift", defaultCategories)).toEqual({
    amount: 1200,
    description: "parents gift",
    category: "Other",
  });
  expect(parseQuickAdd("1,250 Rent for December", defaultCategories)).toEqual({
    amount: 125000,
    description: "Rent for December",
    category: "Bills",
  });
  expect(parseQuickAdd("7", defaultCategories)).toMatchObject({
    amount: 700,
    description: "Other",
  });
  expect(parseQuickAdd("groceries 44.60", defaultCategories)).toEqual({
    amount: 4460,
    description: "groceries",
    category: "Groceries",
  });
  expect(parseQuickAdd("pizza", defaultCategories)).toEqual({
    amount: undefined,
    description: "pizza",
    category: "Eating out",
  });
  expect(parseQuickAdd("0 nothing", defaultCategories)?.amount).toBeUndefined();
  expect(parseQuickAdd("   ", defaultCategories)).toBeUndefined();
});

it("turns each Buying list payment into one ledger row and never an expense", () => {
  const milk = order("Everyday", [
    { date: "2026-12-16", qty: 2, unit: 250 },
    { date: "2026-12-17", qty: 1, unit: 300 },
  ]);
  const rows = ledger(milk);
  expect(rows).toHaveLength(2);
  expect(rows.map((r) => [r.date, r.amount, r.category, r.icon])).toEqual([
    ["2026-12-16", 500, "Groceries", "🥛"],
    ["2026-12-17", 300, "Groceries", "🥛"],
  ]);
  expect(rows.every((r) => r.order === milk && !r.expense)).toBe(true);
  expect(rows[0]).toMatchObject({ qty: 2, unit: 250, description: "Milk" });
});

it("maps order groups to categories by name, Everyday to Groceries, else Other", () => {
  expect(groupCategory("Health", defaultCategories)).toBe("Health");
  expect(groupCategory("health", defaultCategories)).toBe("Health");
  expect(groupCategory("Everyday", defaultCategories)).toBe("Groceries");
  expect(groupCategory("Electronics", defaultCategories)).toBe("Big purchases");
  expect(groupCategory("Electronics", [{ name: "Electronics" }])).toBe(
    "Electronics",
  );
  expect(groupCategory("Electronics", [{ name: "Fun" }])).toBe("Other");
  expect(defaultCategories.find((c) => c.name === "Big purchases")?.icon).toBe(
    "🛍️",
  );
  expect(groupCategory("Toys", defaultCategories)).toBe("Other");
  expect(groupCategory("Everyday", [{ name: "Fun" }])).toBe("Other");
});

it("matches description, category, note, amount and date across terms", () => {
  const [row] = ledger(
    expense("Zinc tablets", "2026-03-05", 125000, "Health", "for winter"),
  );
  for (const term of [
    "zinc",
    "health",
    "winter",
    "1250",
    "2026-03-05",
    "mar 5",
    "zinc health",
  ])
    expect(matches(row, term), term).toBe(true);
  expect(matches(row, "zinc rent")).toBe(false);
});

it("groups rows by day newest first with counts and totals and names recent days", () => {
  const days = byDay(
    ledger(
      expense("a", "2026-12-16", 100),
      expense("b", "2026-12-17", 200),
      expense("c", "2026-12-16", 300),
    ),
  );
  expect(days.map((d) => [d.date, d.rows.length, d.total])).toEqual([
    ["2026-12-17", 1, 200],
    ["2026-12-16", 2, 400],
  ]);
  expect(days[1].rows.map((r) => r.description)).toEqual(["c", "a"]);
  expect(dayLabel("2026-12-17", today)).toMatch(/^Today · /);
  expect(dayLabel("2026-12-16", today)).toMatch(/^Yesterday · /);
  expect(dayLabel("2026-12-10", today, true)).toMatch(/2026/);
});

it("guesses categories from whole words only", () => {
  const guess = (text: string) => guessCategory(text, defaultCategories);
  expect(guess("parents gift")).toBe("Other");
  expect(guess("homemade jam")).toBe("Other");
  expect(guess("Rent for December")).toBe("Bills");
  expect(guess("chicken and tuna")).toBe("Groceries");
  expect(guess("مرغ")).toBe("Groceries");
  expect(guess("lunch")).toBe("Eating out");
  expect(guess("Lunch, with Sam")).toBe("Eating out");
  expect(guess("IKEA lamp")).toBe("Home");
  expect(guess("قبض برق")).toBe("Bills");
  expect(guessCategory("lunch", [{ name: "Fun" }])).toBe("Other");
});

it("guesses from saved keywords and falls back to defaults when none are saved", () => {
  const saved = [
    { name: "Groceries", keywords: ["kale"] },
    { name: "Bills" },
    { name: "Fun", keywords: [] },
  ];
  expect(guessCategory("kale", saved)).toBe("Groceries");
  expect(guessCategory("milk", saved)).toBe("Other");
  expect(guessCategory("internet", saved)).toBe("Bills");
  expect(keywordsOf({ name: "bills" })).toContain("rent");
  expect(keywordsOf({ name: "Fun" })).toEqual([]);
});

it("maps order groups through the saved group categories", () => {
  const mapping = { Everyday: "Home", Gone: "Missing" };
  expect(groupCategory("Everyday", defaultCategories, mapping)).toBe("Home");
  expect(groupCategory("Gone", defaultCategories, mapping)).toBe("Other");
  const rows = expenseRows(
    [order("Everyday", [{ date: "2026-12-16", qty: 1, unit: 100 }])],
    defaultCategories,
    mapping,
  );
  expect(rows[0].category).toBe("Home");
});

it("derives limit state from expenses and Buying list payments inside the month", () => {
  const food = { name: "Groceries", limit: 10000 };
  const state = (
    amount: number,
    c: ExpenseCategory = food,
    month = "2026-12",
  ) => limitState(ledger(expense("x", "2026-12-05", amount)), c, month).state;
  expect(state(1, { name: "Groceries" } as typeof food)).toBe("none");
  expect(state(7999)).toBe("ok");
  expect(state(8000)).toBe("near");
  expect(state(10000)).toBe("near");
  expect(state(10001)).toBe("over");
  expect(state(5000, { ...food, warnAt: 50 })).toBe("near");
  expect(state(4999, { ...food, warnAt: 50 })).toBe("ok");
  expect(state(9000, food, "2026-11")).toBe("ok");
  const rows = ledger(
    expense("a", "2026-12-01", 3000),
    expense("b", "2026-11-30", 90000),
    expense("c", "2027-01-01", 90000),
    expense("d", "2026-12-31", 2000, "Bills"),
    order("Everyday", [
      { date: "2026-12-10", qty: 2, unit: 2500 },
      { date: "2026-11-10", qty: 1, unit: 99999 },
    ]),
  );
  expect(limitState(rows, food, "2026-12")).toEqual({
    state: "near",
    spent: 8000,
    limit: 10000,
  });
});

it("keeps a category with an empty keyword list empty instead of the defaults", () => {
  expect(keywordsOf({ name: "Home", keywords: [] })).toEqual([]);
  expect(guessCategory("ikea", [{ name: "Home", keywords: [] }])).toBe("Other");
  expect(guessCategory("ikea", [{ name: "Home" }])).toBe("Home");
});

it("matches Persian keywords as whole words with Arabic letter variants", () => {
  expect(guessCategory("شیر کم چرب", defaultCategories)).toBe("Groceries");
  expect(guessCategory("شیرینی", defaultCategories)).toBe("Other");
  expect(guessCategory("شير", defaultCategories)).toBe("Groceries");
  expect(guessCategory("كباب", [{ name: "Food", keywords: ["کباب"] }])).toBe(
    "Food",
  );
  expect(guessCategory("کباب", [{ name: "Food", keywords: ["كباب"] }])).toBe(
    "Food",
  );
});

it("builds monthly totals, an average and an on-pace projection per category", () => {
  const rows = ledger(
    expense("a", "2026-08-10", 2000, "Eating out"),
    expense("b", "2026-10-10", 4000, "Eating out"),
    expense("c", "2026-11-10", 6000, "Eating out"),
    expense("d", "2026-11-10", 9999, "Bills"),
    expense("e", "2026-12-03", 3000, "Eating out"),
    order("Eating out", [{ date: "2026-12-10", qty: 1, unit: 500 }]),
  );
  const now = trend(rows, "2026-12", today, "Eating out");
  expect(now.series.map((s) => [s.month, s.total, s.buying])).toEqual([
    ["2026-07", 0, 0],
    ["2026-08", 2000, 0],
    ["2026-09", 0, 0],
    ["2026-10", 4000, 0],
    ["2026-11", 6000, 0],
    ["2026-12", 3500, 500],
  ]);
  expect(now.average).toBe(3000);
  expect(now.projected).toBe(6382);
  expect(now.percent).toBe(113);
  expect(verdict(now, "2026-12")).toBe(
    "On pace for 63.82 this month, 113% above your average.",
  );
  const all = trend(rows, "2026-12", today);
  expect(all.series[4].total).toBe(15999);
  const past = trend(rows, "2026-11", today, "Eating out");
  expect([past.average, past.projected, past.current]).toEqual([
    2000,
    6000,
    false,
  ]);
  expect(verdict(past, "2026-11")).toMatch(
    /^Spent 60 in .*, 200% above your average\.$/,
  );
});

it("leaves the verdict without a comparison when there is no earlier data", () => {
  const rows = ledger(expense("a", "2026-12-03", 1700, "Eating out"));
  const now = trend(rows, "2026-12", today, "Eating out");
  expect(now.average).toBeUndefined();
  expect(verdict(now, "2026-12")).toBe("On pace for 31 this month.");
  const flat = trend(
    ledger(
      expense("a", "2026-11-03", 3100, "Eating out"),
      expense("b", "2026-12-03", 1700, "Eating out"),
    ),
    "2026-12",
    today,
    "Eating out",
  );
  expect(verdict(flat, "2026-12")).toBe(
    "On pace for 31 this month, about your average.",
  );
});

it("keeps the window on today's month and leaves the partial month out of the average", () => {
  const rows = ledger(
    expense("a", "2026-10-10", 4000, "Eating out"),
    expense("b", "2026-11-10", 6000, "Eating out"),
    expense("c", "2026-12-03", 90000, "Eating out"),
    expense("d", "2027-01-05", 90000, "Eating out"),
  );
  const past = trend(rows, "2026-10", today, "Eating out");
  expect(past.series.map((s) => s.month)).toEqual([
    "2026-07",
    "2026-08",
    "2026-09",
    "2026-10",
    "2026-11",
    "2026-12",
  ]);
  expect(past.average).toBe(6000);
  expect(past.spent).toBe(4000);
  expect(trend(rows, "2026-12", today, "Eating out").average).toBe(5000);
});

it("starts a category's average at its own first month", () => {
  const rows = ledger(
    expense("x", "2026-08-02", 100, "Bills"),
    expense("a", "2026-10-10", 4000, "Eating out"),
    expense("b", "2026-11-10", 6000, "Eating out"),
  );
  expect(trend(rows, "2026-12", today, "Eating out").average).toBe(5000);
  expect(trend(rows, "2026-12", today).average).toBe(2525);
});

it("ranks repeated descriptions by total", () => {
  const rows = ledger(
    expense("Lunch", "2026-12-01", 1000, "Eating out"),
    expense("lunch ", "2026-12-02", 1500, "Eating out"),
    expense("Taxi", "2026-12-03", 2000, "Transport"),
  );
  expect(
    topDescriptions(rows).map((g) => [g.row.description, g.count, g.total]),
  ).toEqual([
    ["Lunch", 2, 2500],
    ["Taxi", 1, 2000],
  ]);
});

it("counts today as done with an expense, a Buying list payment today or a no-spend mark", () => {
  const settings = (noSpendDays: string[]): Item => ({
    id: ++id,
    kind: "settings",
    title: "Preferences",
    date: today,
    data: { noSpendDays },
  });
  expect(todayDone([], today)).toBe(false);
  expect(todayDone([expense("Old", "2026-12-16", 100)], today)).toBe(false);
  expect(todayDone([expense("Tea", today, 100)], today)).toBe(true);
  expect(
    todayDone([order("Everyday", [{ date: today, qty: 1, unit: 5 }])], today),
  ).toBe(true);
  expect(
    todayDone(
      [order("Everyday", [{ date: "2026-12-16", qty: 1, unit: 5 }])],
      today,
    ),
  ).toBe(false);
  expect(todayDone([settings([today])], today)).toBe(true);
  expect(todayDone([settings(["2026-12-16"])], today)).toBe(false);
});

it("toggles a no-spend day without duplicates and caps the list", () => {
  expect(markNoSpend(undefined, today, true)).toEqual([today]);
  expect(markNoSpend([today], today, true)).toEqual([today]);
  expect(markNoSpend(["2026-12-18", "2026-12-01"], today, true)).toEqual([
    "2026-12-01",
    today,
    "2026-12-18",
  ]);
  expect(markNoSpend([today, "2026-12-01"], today, false)).toEqual([
    "2026-12-01",
  ]);
  expect(markNoSpend(undefined, today, false)).toEqual([]);
  const full = Array.from(
    { length: 4000 },
    (_, i) => "2000-01-" + String(i).padStart(4, "0"),
  );
  const next = markNoSpend(full, today, true);
  expect(next).toHaveLength(4000);
  expect(next[3999]).toBe(today);
  expect(next).not.toContain(full[0]);
});

it("defaults the spending reminder to 21:00 and keeps an empty one off", () => {
  expect(spendingReminderOf({})).toBe("21:00");
  expect(spendingReminderOf({ spendingReminder: "" })).toBe("");
  expect(spendingReminderOf({ spendingReminder: "20:15" })).toBe("20:15");
});

it("clears the no-spend mark for the day of a saved expense or payment only", () => {
  const prefs: Item = {
    id: 500,
    kind: "settings",
    title: "Preferences",
    date: today,
    data: { noSpendDays: [today, "2026-12-01"] },
  };
  expect(
    clearNoSpend(prefs, expense("Tea", today, 100))?.data.noSpendDays,
  ).toEqual(["2026-12-01"]);
  expect(
    clearNoSpend(prefs, order("Everyday", [{ date: today, qty: 1, unit: 5 }]))
      ?.data.noSpendDays,
  ).toEqual(["2026-12-01"]);
  expect(
    clearNoSpend(prefs, expense("Old", "2026-12-16", 100)),
  ).toBeUndefined();
  expect(clearNoSpend(undefined, expense("Tea", today, 100))).toBeUndefined();
});

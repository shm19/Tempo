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
  itemGroups,
  itemKey,
  inMonth,
  keywordsOf,
  limitState,
  markNoSpend,
  matches,
  parseQuickAdd,
  spokenDay,
  todayDone,
  topDescriptions,
  total,
  trend,
  verdict,
  weekDays,
  weeklySplit,
} from "./expenseData";
import { gregorianCalendar, shamsiCalendar } from "./calendar";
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
  category: string,
  payments: { date: string; qty: number; unit: number }[],
): Order => ({
  id: ++id,
  version: 1,
  kind: "purchase",
  title: "Milk",
  date: today,
  data: {
    productId: "milk",
    category,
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

it("reads a leading count when the text ends with the price", () => {
  for (const text of ["5 tuna 400", "۵ tuna ۴۰۰ هزار"])
    expect(parseQuickAdd(text, defaultCategories), text).toEqual({
      amount: 40000,
      description: "tuna",
      category: "Groceries",
      qty: 5,
    });
  expect(parseQuickAdd("400 tuna", defaultCategories)).toEqual({
    amount: 40000,
    description: "tuna",
    category: "Groceries",
  });
});
it("reads x3 or 3x as the number of items and keeps the price as the total", () => {
  for (const text of [
    "milk x3 120",
    "3x milk 120",
    "120 milk ×3",
    "milk ۳x ۱۲۰",
  ])
    expect(parseQuickAdd(text, defaultCategories), text).toEqual({
      amount: 12000,
      description: "milk",
      category: "Groceries",
      qty: 3,
    });
  expect(parseQuickAdd("milk x3", defaultCategories)).toMatchObject({
    amount: undefined,
    qty: 3,
  });
  expect(parseQuickAdd("milk x1 40", defaultCategories)).not.toHaveProperty(
    "qty",
  );
  expect(parseQuickAdd("xbox 300", defaultCategories)?.description).toBe(
    "xbox",
  );
});
it("takes the price rather than the quantity from a quick add", () => {
  const read = (text: string) => {
    const found = parseQuickAdd(text, defaultCategories);
    return [found?.amount, found?.description];
  };
  expect(read("2 pizzas 30")).toEqual([3000, "pizzas"]);
  expect(read("6 eggs 5")).toEqual([500, "eggs"]);
  expect(read("milk 45 for 2 people")).toEqual([4500, "milk for 2 people"]);
  expect(read("30 coffee with 2 friends")).toEqual([
    3000,
    "coffee with 2 friends",
  ]);
  expect(read("شیر ۲۰ هزار")).toEqual([2000, "شیر"]);
  expect(read("pizza 30 for 2")).toEqual([3000, "pizza for 2"]);
  expect(read("taxi 50 terminal 4")).toEqual([5000, "taxi terminal 4"]);
  expect(read("شیر ۲۰ هزار تومان")).toEqual([2000, "شیر"]);
  expect(read("۶ تخم مرغ ۵ هزار تومان")).toEqual([500, "تخم مرغ"]);
  expect(read("20 تومن شیر")).toEqual([2000, "شیر"]);
});

it("turns each Buying list payment into one ledger row and never an expense", () => {
  const milk = order("Groceries", [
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

it("takes an order's payment category directly from the order", () => {
  const rows = ledger(
    order("Toys", [{ date: "2026-12-16", qty: 1, unit: 100 }]),
    order("Health", [{ date: "2026-12-16", qty: 1, unit: 100 }]),
  );
  expect(rows.map((r) => r.category)).toEqual(["Toys", "Health"]);
  expect(defaultCategories.find((c) => c.name === "Big purchases")?.icon).toBe(
    "🛍️",
  );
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
    order("Groceries", [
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
  expect(now.series.map((s) => [s.month, s.total])).toEqual([
    ["2026-07", 0],
    ["2026-08", 2000],
    ["2026-09", 0],
    ["2026-10", 4000],
    ["2026-11", 6000],
    ["2026-12", 3500],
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
    todayDone([order("Groceries", [{ date: today, qty: 1, unit: 5 }])], today),
  ).toBe(true);
  expect(
    todayDone(
      [order("Groceries", [{ date: "2026-12-16", qty: 1, unit: 5 }])],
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
    clearNoSpend(prefs, order("Groceries", [{ date: today, qty: 1, unit: 5 }]))
      ?.data.noSpendDays,
  ).toEqual(["2026-12-01"]);
  expect(
    clearNoSpend(prefs, expense("Old", "2026-12-16", 100)),
  ).toBeUndefined();
  expect(clearNoSpend(undefined, expense("Tea", today, 100))).toBeUndefined();
});

it("normalizes item names by case and spacing", () => {
  expect(itemKey("  Milk  2%")).toBe("milk 2%");
  expect(itemKey("MILK")).toBe(itemKey(" milk "));
});

it("merges expenses and Buying list purchases of the same name into one item", () => {
  const rows = ledger(
    expense("milk", "2026-12-03", 300),
    expense("  MILK ", "2026-11-05", 200),
    order("Groceries", [{ date: "2026-12-16", qty: 2, unit: 250 }]),
    expense("Milkshake", "2026-12-04", 900, "Eating out"),
  );
  const groups = itemGroups(rows);
  expect(groups.map((g) => g.title)).toEqual(["Milk", "Milkshake"]);
  expect(groups[0]).toMatchObject({
    total: 1000,
    category: "Groceries",
  });
  expect(groups[0].rows).toHaveLength(3);
});

it("sums an item by Gregorian and Shamsi months", () => {
  const rows = ledger(
    expense("Tea", "2026-11-21", 100),
    expense("tea", "2026-11-22", 200),
    expense("Tea", "2026-12-21", 400),
    expense("Tea", "2026-12-22", 800),
  );
  const tea = itemGroups(rows)[0].rows;
  const gregorian = trend(tea, "2026-12", today, "", 6, gregorianCalendar);
  expect(gregorian.series.slice(-2).map((s) => s.total)).toEqual([300, 1200]);
  const month = shamsiCalendar.monthKey(today);
  const shamsi = trend(tea, month, today, "", 6, shamsiCalendar);
  expect(shamsi.series.slice(-2).map((s) => s.total)).toEqual([100, 600]);
});

it("starts the week on Monday, or Saturday under Shamsi", () => {
  expect(weekDays(today)[0]).toBe("2026-12-14");
  expect(weekDays(today)[6]).toBe("2026-12-20");
  const shamsi = weekDays(today, shamsiCalendar);
  expect([shamsi[0], shamsi[6]]).toEqual(["2026-12-12", "2026-12-18"]);
});

it("splits each weekday by category over expenses and purchases once", () => {
  const rows = ledger(
    expense("Cab", "2026-12-15", 1200, "Transport"),
    expense("Bread", "2026-12-15", 300),
    order("Groceries", [{ date: "2026-12-16", qty: 2, unit: 250 }]),
    expense("Outside", "2026-12-21", 999),
  );
  const week = weeklySplit(rows, weekDays(today));
  expect(week.map((d) => d.total)).toEqual([0, 1500, 500, 0, 0, 0, 0]);
  expect(week[1].categories).toEqual([
    { name: "Transport", total: 1200 },
    { name: "Groceries", total: 300 },
  ]);
  expect(week[2].categories).toEqual([{ name: "Groceries", total: 500 }]);
});

it("keeps a renamed order as one item and joins expenses by any of its titles", () => {
  const first = order("Groceries", [{ date: "2026-11-01", qty: 1, unit: 200 }]);
  const renamed = {
    ...order("Groceries", [{ date: "2026-12-01", qty: 1, unit: 250 }]),
    title: "Milk 2%",
  };
  const groups = itemGroups(
    ledger(first, renamed, expense("milk 2%", "2026-12-05", 300)),
  );
  expect(groups).toHaveLength(1);
  expect(groups[0].rows).toHaveLength(3);
  expect(groups[0].title).toBe("Milk 2%");
});

it("keeps two products with the same title apart and groups loose expenses by title", () => {
  const other = order("Groceries", [{ date: "2026-12-02", qty: 1, unit: 900 }]);
  other.data.productId = "other-milk";
  const groups = itemGroups(
    ledger(
      order("Groceries", [{ date: "2026-12-01", qty: 1, unit: 200 }]),
      other,
      expense("Bread", "2026-12-03", 100),
      expense("bread", "2026-12-04", 100),
    ),
  );
  expect(groups.map((g) => g.key).sort()).toEqual([
    "p:milk",
    "p:other-milk",
    "t:bread",
  ]);
  expect(groups.find((g) => g.key === "t:bread")?.rows).toHaveLength(2);
});

it("folds Persian letter variants and Eastern digits in item names", () => {
  expect(itemKey("چاي")).toBe(itemKey("چای"));
  expect(itemKey("شیر ۲")).toBe("شیر 2");
  expect(itemKey("كتاب")).toBe(itemKey("کتاب"));
});

it.each([
  ["taxi 80 yesterday", "taxi 80", "2026-12-23"],
  ["Yesterday taxi 80", "taxi 80", "2026-12-23"],
  ["taxi 80 day before yesterday", "taxi 80", "2026-12-22"],
  ["taxi 80 3 days ago", "taxi 80", "2026-12-21"],
  ["taxi 80 ۳ days ago", "taxi 80", "2026-12-21"],
  ["taxi 80 last friday", "taxi 80", "2026-12-18"],
  ["taxi 80 last thursday", "taxi 80", "2026-12-17"],
  ["نان ۲۰ دیروز", "نان ۲۰", "2026-12-23"],
  ["yesterdays news 5", "yesterdays news 5", undefined],
])("reads the day in %s", (raw, text, date) => {
  expect(spokenDay(raw, "2026-12-24")).toEqual(
    date ? { text, date } : { text },
  );
});

it("counts Snap and Tapsi as Transport but not Snapfood", () => {
  const guess = (text: string) => guessCategory(text, defaultCategories);
  expect(["Snap to work", "tapsi", "تپسی"].map(guess)).toEqual(
    Array(3).fill("Transport"),
  );
  expect(guess("snapfood")).toBe("Other");
});

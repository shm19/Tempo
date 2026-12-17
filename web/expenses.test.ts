import { expect, it } from "vitest";
import {
  byDay,
  categoryTotals,
  comparison,
  coverage,
  dayLabel,
  defaultCategories,
  expenseRows,
  guessCategory,
  groupCategory,
  inMonth,
  matches,
  parseQuickAdd,
  total,
} from "./expenseData";
import type { Item } from "./model";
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
    category: "Rent",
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
  expect(groupCategory("Electronics", defaultCategories)).toBe("Other");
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
  expect(guess("Rent for December")).toBe("Rent");
  expect(guess("lunch")).toBe("Eating out");
  expect(guess("Lunch, with Sam")).toBe("Eating out");
  expect(guess("IKEA lamp")).toBe("Home");
  expect(guess("قبض برق")).toBe("Bills");
  expect(guessCategory("lunch", [{ name: "Fun" }])).toBe("Other");
});

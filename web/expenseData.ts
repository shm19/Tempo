import {
  displayDate,
  shift,
  type Data,
  type ExpenseCategory,
  type Item,
} from "./model";
import { money, parsePrice, productIcon, type Order } from "./purchases";

export type Expense = Item & {
  kind: "expense";
  data: { amount: number; category: string; note?: string; media?: number[] };
};
export const isExpense = (x: Item): x is Expense => x.kind === "expense";
export type Row = {
  key: string;
  seq: number;
  date: string;
  description: string;
  icon: string;
  category: string;
  amount: number;
  note?: string;
  receipt?: boolean;
  expense?: Expense;
  order?: Order;
  qty?: number;
  unit?: number;
};
export const otherCategory = "Other";
export const defaultCategories: ExpenseCategory[] = [
  {
    name: "Groceries",
    icon: "🛒",
    keywords: [
      "grocery",
      "groceries",
      "supermarket",
      "market",
      "chips",
      "milk",
      "meat",
      "chicken",
      "fruit",
      "fruits",
      "tuna",
      "beans",
      "bread",
      "rice",
      "چیپس",
      "شیر",
      "گوشت",
      "مرغ",
      "میوه",
      "تن",
      "لوبیا",
      "نان",
      "رب",
    ],
  },
  {
    name: "Eating out",
    icon: "🍽️",
    keywords: [
      "pizza",
      "پیتزا",
      "lunch",
      "dinner",
      "coffee",
      "cafe",
      "sushi",
      "falafel",
      "restaurant",
      "رستوران",
    ],
  },
  {
    name: "Bills",
    icon: "🧾",
    keywords: [
      "bill",
      "bills",
      "قبض",
      "internet",
      "phone",
      "electric",
      "electricity",
      "gas",
      "water",
      "rent",
      "اجاره",
    ],
  },
  {
    name: "Transport",
    icon: "🚌",
    keywords: ["taxi", "uber", "bus", "metro", "train", "fuel", "اسنپ"],
  },
  {
    name: "Home",
    icon: "🛋️",
    keywords: ["ikea", "clean", "cleaning", "bulb", "plant", "furniture"],
  },
  {
    name: "Health",
    icon: "💊",
    keywords: ["pharmacy", "pharma", "doctor", "dentist", "gym", "دارو"],
  },
  { name: "Entertainment", icon: "🎬" },
  { name: "Big purchases", icon: "🛍️" },
  { name: otherCategory, icon: "📦" },
];
export const categoriesOf = (saved?: ExpenseCategory[]) =>
  saved?.length ? saved : defaultCategories;
export const categoryIcon = (categories: ExpenseCategory[], name: string) =>
  categories.find((c) => c.name === name)?.icon || "🏷️";
const same = (a: string, b: string) =>
  a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
export function groupCategory(
  group: string,
  categories: ExpenseCategory[],
  mapping: Record<string, string> = {},
) {
  const chosen = categories.find((c) => c.name === mapping[group]);
  if (chosen) return chosen.name;
  const named = categories.find((c) => same(c.name, group));
  if (named) return named.name;
  const groceries = categories.find((c) => same(c.name, "Groceries"));
  if (same(group, "Everyday") && groceries) return groceries.name;
  const big = categories.find((c) => same(c.name, "Big purchases"));
  return same(group, "Electronics") && big ? big.name : otherCategory;
}
export function expenseRows(
  items: Item[],
  categories: ExpenseCategory[],
  mapping?: Record<string, string>,
): Row[] {
  const rows: Row[] = [];
  for (const x of items) {
    if (isExpense(x))
      rows.push({
        key: "e" + x.id,
        seq: x.id * 1000,
        date: x.date,
        description: x.title,
        icon: categoryIcon(categories, x.data.category),
        category: x.data.category,
        amount: x.data.amount,
        note: x.data.note,
        receipt: !!x.data.media?.length,
        expense: x,
      });
    else if (x.kind === "purchase") {
      const order = x as Order;
      order.data.payments.forEach((p, i) =>
        rows.push({
          key: "p" + order.id + "-" + i,
          seq: order.id * 1000 + i,
          date: p.date,
          description: order.title,
          icon: productIcon(order),
          category: groupCategory(order.data.group, categories, mapping),
          amount: p.qty * p.unit,
          order,
          qty: p.qty,
          unit: p.unit,
        }),
      );
    }
  }
  return rows;
}
export const total = (rows: Row[]) => rows.reduce((n, r) => n + r.amount, 0);
export const inMonth = (rows: Row[], month: string) =>
  rows.filter((r) => r.date.startsWith(month));
export const monthsOf = (rows: Row[], today: string, picked = today) =>
  [
    ...new Set([
      today.slice(0, 7),
      picked.slice(0, 7),
      ...rows.map((r) => r.date.slice(0, 7)),
    ]),
  ]
    .sort()
    .reverse();
export const monthName = (month: string, opts = { month: "long" } as const) =>
  displayDate(month + "-01", { year: "numeric", ...opts });
export const daysIn = (month: string) =>
  new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
export const previousMonth = (month: string) =>
  shift(month + "-01", -1).slice(0, 7);
export function comparison(rows: Row[], month: string, today: string) {
  const previous = previousMonth(month);
  const current = month === today.slice(0, 7);
  const cut = current ? Number(today.slice(8)) : daysIn(month);
  const upTo = (m: string) =>
    rows.filter(
      (r) =>
        r.date.startsWith(m) && (!current || Number(r.date.slice(8)) <= cut),
    );
  const now = total(upTo(month)),
    before = total(upTo(previous));
  return {
    now,
    before,
    previous,
    current,
    percent: before ? Math.round(((now - before) * 100) / before) : undefined,
  };
}
export function coverage(month: string, today: string, spent: number) {
  const length = daysIn(month);
  const current = month === today.slice(0, 7);
  const days = current ? Number(today.slice(8)) : length;
  return {
    days,
    length,
    left: length - days,
    perDay: Math.round(spent / days),
    current,
  };
}
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const persian = (text: string) =>
  text.replaceAll("\u064a", "\u06cc").replaceAll("\u0643", "\u06a9");
const wholeWords = (words: string[]) =>
  new RegExp(
    "(?<![\\p{L}\\p{N}])(?:" +
      words.map((w) => escape(persian(w))).join("|") +
      ")(?![\\p{L}\\p{N}])",
    "iu",
  );
export const keywordsOf = (c: ExpenseCategory) =>
  c.keywords ??
  defaultCategories.find((d) => same(d.name, c.name))?.keywords ??
  [];
export function guessCategory(text: string, categories: ExpenseCategory[]) {
  const spelled = persian(text);
  const named = categories.find((c) => wholeWords([c.name]).test(spelled));
  if (named) return named.name;
  const hit = categories.find((c) => {
    const words = keywordsOf(c);
    return words.length > 0 && wholeWords(words).test(spelled);
  });
  return hit?.name ?? otherCategory;
}
export function parseQuickAdd(text: string, categories: ExpenseCategory[]) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;
  const at = words.findIndex((w) => !!parsePrice(w));
  const amount = at < 0 ? undefined : parsePrice(words[at]);
  const description = words
    .filter((_, i) => i !== at)
    .join(" ")
    .slice(0, 120);
  const category = guessCategory(description, categories);
  return { amount, description: description || category, category };
}
export const dateName = (date: string) =>
  displayDate(date, { year: "numeric", month: "short", day: "numeric" });
export function matches(row: Row, query: string) {
  const text = [
    row.description,
    row.category,
    row.note ?? "",
    row.date,
    dateName(row.date),
    money(row.amount),
  ]
    .join(" ")
    .replaceAll(",", "")
    .toLocaleLowerCase();
  return query
    .replaceAll(",", "")
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => text.includes(term));
}
export function byDay(rows: Row[]) {
  const sorted = [...rows].sort(
    (a, b) => b.date.localeCompare(a.date) || b.seq - a.seq,
  );
  const days: { date: string; rows: Row[]; total: number }[] = [];
  for (const row of sorted) {
    const last = days[days.length - 1];
    if (last?.date === row.date) {
      last.rows.push(row);
      last.total += row.amount;
    } else days.push({ date: row.date, rows: [row], total: row.amount });
  }
  return days;
}
export function dayLabel(date: string, today: string, year = false) {
  const text = displayDate(date, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(year ? { year: "numeric" } : {}),
  });
  return date === today
    ? "Today · " + text
    : date === shift(today, -1)
      ? "Yesterday · " + text
      : text;
}
export const categoryTotals = (rows: Row[], categories: ExpenseCategory[]) => {
  const names = [
    ...new Set([
      ...categories.map((c) => c.name),
      ...rows.map((r) => r.category),
    ]),
  ];
  return names.map((name) => ({
    name,
    icon: categoryIcon(categories, name),
    total: total(rows.filter((r) => r.category === name)),
  }));
};

export type LimitState = "none" | "ok" | "near" | "over";
export function stateFor(spent: number, category?: ExpenseCategory) {
  const limit = category?.limit;
  const state: LimitState = !limit
    ? "none"
    : spent > limit
      ? "over"
      : spent * 100 >= limit * (category.warnAt ?? 80)
        ? "near"
        : "ok";
  return state;
}
export function limitState(
  rows: Row[],
  category: ExpenseCategory,
  month: string,
) {
  const spent = total(
    inMonth(rows, month).filter((r) => r.category === category.name),
  );
  return { state: stateFor(spent, category), spent, limit: category.limit };
}
export const buyingGroups = (items: Item[], saved: string[] = []) => [
  ...new Set([
    "Everyday",
    "Electronics",
    ...saved,
    ...items
      .filter((x) => x.kind === "purchase")
      .map((x) => (x as Order).data.group),
  ]),
];
export const monthsEnding = (month: string, n: number) => {
  const list = [month];
  while (list.length < n) list.unshift(previousMonth(list[0]));
  return list;
};
export function trend(
  rows: Row[],
  month: string,
  today: string,
  category = "",
  n = 6,
) {
  const now = today.slice(0, 7);
  const scoped = category ? rows.filter((r) => r.category === category) : rows;
  const first = scoped.reduce<string | undefined>(
    (m, r) => (!m || r.date < m ? r.date : m),
    undefined,
  );
  const series = monthsEnding(now, n).map((m) => {
    const monthly = inMonth(scoped, m);
    return {
      month: m,
      total: total(monthly),
      buying: total(monthly.filter((r) => r.order)),
    };
  });
  const complete = series.filter(
    (s) =>
      first !== undefined &&
      s.month >= first.slice(0, 7) &&
      s.month < now &&
      s.month !== month,
  );
  const average = complete.length
    ? Math.round(
        complete.reduce((sum, s) => sum + s.total, 0) / complete.length,
      )
    : undefined;
  const spent = total(inMonth(scoped, month));
  const cover = coverage(month, today, spent);
  const projected = cover.current
    ? Math.round((spent * cover.length) / cover.days)
    : spent;
  return {
    series,
    average,
    spent,
    projected,
    current: cover.current,
    percent: average
      ? Math.round(((projected - average) * 100) / average)
      : undefined,
  };
}
export function verdict(t: ReturnType<typeof trend>, month: string) {
  const lead = t.current
    ? "On pace for " + money(t.projected) + " this month"
    : "Spent " + money(t.projected) + " in " + monthName(month);
  if (t.percent === undefined) return lead + ".";
  const gap =
    Math.abs(t.percent) <= 5
      ? "about"
      : Math.abs(t.percent) + "% " + (t.percent > 0 ? "above" : "below");
  return lead + ", " + gap + " your average.";
}
export function topDescriptions(rows: Row[], n = 6) {
  const groups = new Map<string, { row: Row; count: number; total: number }>();
  for (const row of rows) {
    const key = row.description.trim().toLocaleLowerCase();
    const group = groups.get(key) ?? { row, count: 0, total: 0 };
    group.count++;
    group.total += row.amount;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.total - a.total).slice(0, n);
}
export const defaultSpendingReminder = "21:00";
export const spendingReminderOf = (data: Data) =>
  data.spendingReminder ?? defaultSpendingReminder;
export const maxNoSpendDays = 4000;
export function markNoSpend(days: string[] = [], day: string, on: boolean) {
  const rest = days.filter((d) => d !== day);
  return on ? [...rest, day].sort().slice(-maxNoSpendDays) : rest;
}
const spentOn = (x: Item, day: string) =>
  (isExpense(x) && x.date === day) ||
  (x.kind === "purchase" &&
    (x as Order).data.payments.some((p) => p.date === day));
export const todayDone = (items: Item[], today: string) =>
  items.some(
    (x) =>
      (x.kind === "settings" && !!x.data.noSpendDays?.includes(today)) ||
      spentOn(x, today),
  );
export function clearNoSpend(settings: Item | undefined, saved: Item) {
  const days = settings?.data.noSpendDays;
  const next = days?.filter((d) => !spentOn(saved, d));
  if (settings && days && next && next.length !== days.length)
    return { ...settings, data: { ...settings.data, noSpendDays: next } };
}

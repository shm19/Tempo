import { gregorianCalendar, type Calendar } from "./calendar";
import { shift, type ExpenseCategory, type Item } from "./model";
import {
  latinDigits,
  money,
  parsePrice,
  productIcon,
  type Order,
} from "./purchases";

export type Expense = Item & {
  kind: "expense";
  data: {
    amount: number;
    category: string;
    note?: string;
    media?: number[];
    qty?: number;
  };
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
    keywords: [
      "taxi",
      "uber",
      "snap",
      "tapsi",
      "bus",
      "metro",
      "train",
      "fuel",
      "اسنپ",
      "تپسی",
    ],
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
export function expenseRows(
  items: Item[],
  categories: ExpenseCategory[],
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
        ...(x.data.qty && {
          qty: x.data.qty,
          unit: Math.round(x.data.amount / x.data.qty),
        }),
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
          category: order.data.category,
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
export const itemsIn = (rows: Row[]) =>
  rows.reduce((n, r) => n + (r.qty ?? 1), 0);
export const total = (rows: Row[]) => rows.reduce((n, r) => n + r.amount, 0);
export const inMonth = (
  rows: Row[],
  month: string,
  cal: Calendar = gregorianCalendar,
) => rows.filter((r) => cal.monthKey(r.date) === month);
export const monthsOf = (
  rows: Row[],
  today: string,
  picked = today,
  { monthKey } = gregorianCalendar,
) =>
  [
    ...new Set([
      monthKey(today),
      monthKey(picked),
      ...rows.map((r) => monthKey(r.date)),
    ]),
  ]
    .sort()
    .reverse();
export const previousMonth = (
  month: string,
  { shiftMonth } = gregorianCalendar,
) => shiftMonth(month, -1);
export function comparison(
  rows: Row[],
  month: string,
  today: string,
  cal: Calendar = gregorianCalendar,
) {
  const { monthKey, dayOfMonth, monthDays } = cal;
  const previous = previousMonth(month, cal);
  const current = month === monthKey(today);
  const cut = current ? dayOfMonth(today) : monthDays(month);
  const upTo = (m: string) =>
    rows.filter(
      (r) => monthKey(r.date) === m && (!current || dayOfMonth(r.date) <= cut),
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
export function coverage(
  month: string,
  today: string,
  spent: number,
  { monthKey, dayOfMonth, monthDays } = gregorianCalendar,
) {
  const length = monthDays(month);
  const current = month === monthKey(today);
  const days = current ? dayOfMonth(today) : length;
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
const weekdays = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const pastDays: [string, (match: string[], today: string) => number][] = [
  ["day before yesterday|پریروز", () => 2],
  ["yesterday|دیروز", () => 1],
  ["today|امروز", () => 0],
  ["([\\d۰-۹٠-٩]{1,3})\\s+days?\\s+ago", (m) => Number(latinDigits(m[1]))],
  [
    "last\\s+(" + weekdays.join("|") + ")",
    (m, today) =>
      (new Date(today + "T12:00").getDay() -
        weekdays.indexOf(m[1].toLowerCase()) +
        7) %
        7 || 7,
  ],
];
export function spokenDay(text: string, today: string) {
  for (const [words, daysAgo] of pastDays) {
    const match = new RegExp(
      "(?<![\\p{L}\\p{N}])(?:" + words + ")(?![\\p{L}\\p{N}])",
      "iu",
    ).exec(text);
    if (match)
      return {
        text: text.replace(match[0], " ").replace(/\s+/g, " ").trim(),
        date: shift(today, -daysAgo(match, today)),
      };
  }
  return { text };
}
export const maxItems = 999;
export function priceEach(total: number, qty: number) {
  const unit = Math.round(total / qty);
  return (unit * qty === total ? "" : "≈") + money(unit);
}
const itemCount = /^(?:[x×]([1-9]\d{0,2})|([1-9]\d{0,2})[x×])$/i;
const priceUnit = /^(?:هزار|هزارتومن|هزارتومان|تومن|تومان|tomans?)$/i;
export function parseQuickAdd(
  text: string,
  categories: ExpenseCategory[],
  chosen?: string,
) {
  const words: string[] = [];
  let priced = false;
  let qty: number | undefined;
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    if (priced && priceUnit.test(word)) continue;
    const counted = itemCount.exec(latinDigits(word));
    if (counted && !qty) {
      qty = Number(counted[1] ?? counted[2]);
      priced = false;
      continue;
    }
    priced = !!parsePrice(word);
    words.push(word);
  }
  if (!words.length) return;
  const lead = latinDigits(words[0]);
  if (
    !qty &&
    words.length > 2 &&
    /^[1-9]\d{0,2}$/.test(lead) &&
    parsePrice(words.at(-1)!)
  ) {
    qty = Number(lead);
    words.shift();
  }
  const prices = words.map((w) => parsePrice(w) || 0);
  const amount =
    (prices[0] && prices.at(-1)) || Math.max(...prices) || undefined;
  const at = amount ? prices.lastIndexOf(amount) : -1;
  const description = words
    .filter((_, i) => i !== at)
    .join(" ")
    .slice(0, 120);
  const category = chosen ?? guessCategory(description, categories);
  return {
    amount,
    description: description || category,
    category,
    ...(qty && qty > 1 && { qty }),
  };
}
export const dateName = (date: string, { displayDate } = gregorianCalendar) =>
  displayDate(date, { year: "numeric", month: "short", day: "numeric" });
export function matches(
  row: Row,
  query: string,
  cal: Calendar = gregorianCalendar,
) {
  const text = [
    row.description,
    row.category,
    row.note ?? "",
    row.date,
    dateName(row.date, cal),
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
export function dayLabel(
  date: string,
  today: string,
  year = false,
  { displayDate } = gregorianCalendar,
) {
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
  cal: Calendar = gregorianCalendar,
) {
  const spent = total(
    inMonth(rows, month, cal).filter((r) => r.category === category.name),
  );
  return { state: stateFor(spent, category), spent, limit: category.limit };
}
export const monthsEnding = (
  month: string,
  n: number,
  cal: Calendar = gregorianCalendar,
) => {
  const list = [month];
  while (list.length < n) list.unshift(previousMonth(list[0], cal));
  return list;
};
export function trend(
  rows: Row[],
  month: string,
  today: string,
  category = "",
  n = 6,
  cal: Calendar = gregorianCalendar,
) {
  const { monthKey } = cal;
  const now = monthKey(today);
  const scoped = category ? rows.filter((r) => r.category === category) : rows;
  const first = scoped.reduce<string | undefined>(
    (m, r) => (!m || r.date < m ? r.date : m),
    undefined,
  );
  const series = monthsEnding(now, n, cal).map((m) => {
    const monthly = inMonth(scoped, m, cal);
    return {
      month: m,
      total: total(monthly),
    };
  });
  const complete = series.filter(
    (s) =>
      first !== undefined &&
      s.month >= monthKey(first) &&
      s.month < now &&
      s.month !== month,
  );
  const average = complete.length
    ? Math.round(
        complete.reduce((sum, s) => sum + s.total, 0) / complete.length,
      )
    : undefined;
  const spent = total(inMonth(scoped, month, cal));
  const cover = coverage(month, today, spent, cal);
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
export function verdict(
  t: ReturnType<typeof trend>,
  month: string,
  { monthLabel } = gregorianCalendar,
) {
  const lead = t.current
    ? "On pace for " + money(t.projected) + " this month"
    : "Spent " + money(t.projected) + " in " + monthLabel(month);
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
    const key = itemKey(row.description);
    const group = groups.get(key) ?? { row, count: 0, total: 0 };
    group.count++;
    group.total += row.amount;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.total - a.total).slice(0, n);
}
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

export const itemKey = (text: string) =>
  persian(latinDigits(text)).trim().replace(/\s+/g, " ").toLocaleLowerCase();
export const productKey = (productId: string) => "p:" + productId;
type ItemGroup = {
  key: string;
  title: string;
  category: string;
  icon: string;
  rows: Row[];
  total: number;
};
export function itemGroups(rows: Row[]) {
  const sorted = [...rows].sort(
    (a, b) => a.date.localeCompare(b.date) || a.seq - b.seq,
  );
  const groups = new Map<string, ItemGroup>();
  const titles = new Map<string, Set<string>>();
  const add = (key: string, row: Row) => {
    const group = groups.get(key) ?? {
      key,
      title: row.description,
      category: row.category,
      icon: row.icon,
      rows: [],
      total: 0,
    };
    group.rows.push(row);
    group.total += row.amount;
    group.category = row.category;
    group.icon = row.icon;
    groups.set(key, group);
    return group;
  };
  for (const row of sorted) {
    if (!row.order) continue;
    const key = productKey(row.order.data.productId);
    add(key, row);
    if (!titles.has(key)) titles.set(key, new Set());
    titles.get(key)!.add(itemKey(row.description));
  }
  const latest = (group: ItemGroup) => group.rows[group.rows.length - 1].date;
  for (const row of sorted) {
    if (row.order) continue;
    const name = itemKey(row.description);
    const product = [...groups.values()]
      .filter((g) => titles.get(g.key)?.has(name))
      .sort((a, b) => latest(b).localeCompare(latest(a)))[0];
    add(product?.key ?? "t:" + name, row);
  }
  for (const group of groups.values()) {
    group.rows.sort((a, b) => a.date.localeCompare(b.date) || a.seq - b.seq);
    const last =
      [...group.rows].reverse().find((r) => r.order) ?? group.rows[0];
    group.title = last.description;
    group.category = last.category;
    group.icon = last.icon;
  }
  return [...groups.values()].sort(
    (a, b) => b.rows.length - a.rows.length || b.total - a.total,
  );
}
export const weekDays = (day: string, cal: Calendar = gregorianCalendar) =>
  Array.from({ length: 7 }, (_, i) => shift(day, i - cal.weekOffset(day)));
export function weeklySplit(rows: Row[], days: string[]) {
  return days.map((date) => {
    const scoped = rows.filter((r) => r.date === date);
    const names = [...new Set(scoped.map((r) => r.category))];
    return {
      date,
      total: total(scoped),
      categories: names.map((name) => ({
        name,
        total: total(scoped.filter((r) => r.category === name)),
      })),
    };
  });
}

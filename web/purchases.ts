import type { Item } from "./model";
export type Payment = { date: string; qty: number; unit: number };
export type OrderData = {
  productId: string;
  category: string;
  quantity: number;
  estimate?: number;
  priority: number;
  icon?: string;
  body?: string;
  due?: string;
  payments: Payment[];
};
export type Order = Item & { kind: "purchase"; data: OrderData };
export const isOrder = (x: Item): x is Order => x.kind === "purchase";
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const fraction = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const money = (cents: number) =>
  (Number.isInteger(cents / 100) ? whole : fraction).format(cents / 100);
const eastern = /[\u06f0-\u06f9\u0660-\u0669\u066b\u066c]/g;
const latin = (c: string) =>
  c === "\u066b" ? "." : c === "\u066c" ? "," : String(c.charCodeAt(0) & 15);
export const latinDigits = (text: string) => text.replace(eastern, latin);
export function parsePrice(text: string) {
  const v = latinDigits(text.trim());
  const match = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?([Kk])?$/.exec(v);
  if (!match) return;
  const cents =
    (Number(match[1].replaceAll(",", "")) * 100 +
      Number((match[2] || "").padEnd(2, "0"))) *
    (match[3] ? 1000 : 1);
  if (cents <= 90000000000) return cents;
}
export const spent = (o: Order) =>
  o.data.payments.reduce((n, h) => n + h.qty * h.unit, 0);
export const bought = (o: Order) =>
  o.data.payments.reduce((n, h) => n + h.qty, 0);
export const remaining = (o: Order) => o.data.quantity - bought(o);
export const outstanding = (o: Order) => remaining(o) * (o.data.estimate ?? 0);
export const lastDay = (o: Order) =>
  o.data.payments.reduce((day, h) => (day > h.date ? day : h.date), "");
export const productIcon = (o: Order) => o.data.icon || "📦";
export function catalog(orders: Order[]) {
  const map = new Map<
    string,
    { order: Order; count: number; latest?: Payment }
  >();
  for (const order of [...orders].sort((a, b) => a.id - b.id)) {
    const key = order.data.productId;
    const record = map.get(key) ?? { order, count: 0, latest: undefined };
    if (order.id > record.order.id) record.order = order;
    for (const h of order.data.payments) {
      record.count++;
      if (!record.latest || record.latest.date <= h.date) record.latest = h;
    }
    map.set(key, record);
  }
  return [...map.values()].sort(
    (a, b) =>
      (b.latest?.date ?? "").localeCompare(a.latest?.date ?? "") ||
      b.order.id - a.order.id,
  );
}
export function newOrder(
  today: string,
  title: string,
  category?: string,
  record?: ReturnType<typeof catalog>[number],
): Order {
  const prior = record?.order.data;
  return {
    id: 0,
    kind: "purchase",
    title: record?.order.title ?? title,
    date: today,
    data: {
      productId: prior?.productId ?? crypto.randomUUID(),
      category: category ?? prior?.category ?? "Other",
      priority: prior?.priority ?? 0,
      icon: prior?.icon,
      body: prior?.body,
      estimate: record?.latest?.unit ?? prior?.estimate,
      quantity: 1,
      payments: [],
    },
  };
}

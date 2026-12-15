export type Kind =
  "task" | "journal" | "note" | "habit" | "focus" | "activity" | "settings";
export type Data = {
  priority?: number;
  repeat?: "daily" | "weekly" | "monthly";
  weekdays?: number[];
  monthDay?: number;
  lead?: number;
  due?: string;
  reminder?: string;
  list?: string;
  done?: boolean;
  time?: string;
  minutes?: number;
  pinned?: boolean;
  steps?: { title: string; done: boolean }[];
  body?: string;
  media?: number[];
  mood?: number;
  days?: string[];
  taskId?: number;
  breakMinutes?: number;
  lists?: string[];
};
export type Draft = { kind: Kind; date: string; title: string; data: Data };
export type Item = Draft & { id: number; version?: number };
export type Props = {
  items: Item[];
  today: string;
  put: (x: Draft | Item) => Promise<Item>;
  edit: (x: Item | Draft) => void | boolean;
  focusId?: number;
};
export function dayKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((x) => String(x).padStart(2, "0"))
    .join("-");
}
export function shift(iso: string, days: number) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + days);
  return dayKey(d);
}
export const displayDate = (
  iso: string,
  opts: Intl.DateTimeFormatOptions = {
    weekday: "short",
    month: "short",
    day: "numeric",
  },
) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", opts);
export const minutes = (n: number) =>
  n >= 60
    ? Math.floor(n / 60) + "h " + (n % 60 ? (n % 60) + "m" : "")
    : n + "m";
export const timeNow = () => new Date().toTimeString().slice(0, 5);
export const faces = ["😞", "🙁", "😐", "🙂", "😄"];
export const moods = ["Rough", "Low", "Okay", "Good", "Great"];
export const defaultLists = ["Inbox", "Hobbies", "Soul", "Career", "Work"];
export const getLists = (items: Item[]) =>
  Array.from(
    new Set([
      ...defaultLists,
      ...(items.find((x) => x.kind === "settings")?.data.lists ?? []),
      ...items.flatMap((x) => (x.data.list ? [x.data.list] : [])),
    ]),
  );
export function changeDay(h: Item, d: string) {
  const days = h.data.days ?? [];
  return {
    ...h,
    data: {
      ...h.data,
      days: days.includes(d) ? days.filter((x) => x !== d) : [...days, d],
    },
  };
}
export function taskDraft(title: string, date: string, list: string): Draft {
  return { kind: "task", title, date, data: { list, done: false } };
}
export function newJournal(date: string): Draft {
  return { kind: "journal", title: "Journal", date, data: { body: "" } };
}
export const byDate = (a: Item, b: Item) =>
  b.date.localeCompare(a.date) || b.id - a.id;
export function reschedule<T extends Draft>(item: T): T {
  const { time, lead } = item.data;
  if (lead === undefined) return item;
  if (!time)
    return {
      ...item,
      data: { ...item.data, reminder: undefined, lead: undefined },
    };
  const d = new Date(new Date(item.date + "T" + time).getTime() - lead * 60000);
  if (!Number.isFinite(d.getTime())) return item;
  return {
    ...item,
    data: {
      ...item.data,
      reminder: dayKey(d) + "T" + d.toTimeString().slice(0, 5),
    },
  };
}

export function onToday(t: Item, today: string) {
  return (
    t.kind === "task" &&
    !!t.date &&
    (t.date === today ||
      (!t.data.done &&
        (t.date < today || (!!t.data.due && t.data.due <= today))))
  );
}
export function taskDate(date: string, today: string) {
  if (!date) return "No date";
  return date === shift(today, -1)
    ? "Yesterday"
    : date === today
      ? "Today"
      : displayDate(date, {
          month: "short",
          day: "numeric",
          year: date.slice(0, 4) !== today.slice(0, 4) ? "numeric" : undefined,
        });
}

export function clearTaskDate<T extends Draft>(item: T): T {
  return {
    ...item,
    date: "",
    data: {
      ...item.data,
      time: undefined,
      due: undefined,
      reminder: undefined,
      lead: undefined,
      repeat: undefined,
      monthDay: undefined,
      weekdays: undefined,
    },
  };
}

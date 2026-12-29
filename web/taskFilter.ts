import { stored } from "./Disclosure";
import { manualOrder } from "./taskDrag";
import { shift, type Item } from "./model";

export type TaskFilter = {
  lists: string[];
  prio: string;
  due: string;
  sort: string;
};
export const blankFilter: TaskFilter = {
  lists: [],
  prio: "",
  due: "",
  sort: "manual",
};
export const dueOptions = [
  { value: "overdue", label: "Overdue", chip: "Overdue" },
  { value: "today", label: "Today", chip: "Due today" },
  { value: "tomorrow", label: "Tomorrow", chip: "Due tomorrow" },
  { value: "week", label: "Next 7 days", chip: "Due next 7 days" },
  { value: "none", label: "No date", chip: "No date" },
];
export const sortOptions = [
  { value: "due", label: "Due date" },
  { value: "priority", label: "Priority" },
  { value: "title", label: "Title" },
  { value: "estimate", label: "Estimate" },
  { value: "deadline", label: "Deadline" },
];
const pick = (value: unknown, allowed: string[], fallback: string) =>
  typeof value === "string" && allowed.includes(value) ? value : fallback;
export function cleanFilter(
  raw: unknown,
  lists: string[],
  base: TaskFilter = blankFilter,
): TaskFilter {
  const f = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  return {
    lists: Array.isArray(f.lists)
      ? f.lists.filter((l): l is string => lists.includes(l))
      : [],
    prio: pick(f.prio, ["0", "1", "2", "3"], ""),
    due: pick(
      f.due,
      dueOptions.map((o) => o.value),
      "",
    ),
    sort: pick(
      f.sort,
      ["manual", ...sortOptions.map((o) => o.value)],
      base.sort,
    ),
  };
}
export const filterKey = (page: string, list?: string, smart?: string) =>
  "tempo-task-filter:" +
  (smart ? "smart:" + smart : list ? "list:" + list : page);
export const defaultFilter = (page: string): TaskFilter =>
  page === "Today" ? { ...blankFilter, sort: "due" } : blankFilter;
export function loadFilter(key: string, lists: string[], base = blankFilter) {
  try {
    return cleanFilter(JSON.parse(stored.get(key) ?? "null"), lists, base);
  } catch {
    return base;
  }
}
export const saveFilter = (key: string, f: TaskFilter) =>
  stored.set(key, JSON.stringify(f));
export function replaceInFilters(from: string, to?: string) {
  const own = filterKey("", from);
  const kept = stored.get(own);
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith("tempo-task-filter:")) continue;
    try {
      const filter = JSON.parse(stored.get(key) ?? "null") as TaskFilter;
      if (!filter?.lists?.includes(from)) continue;
      const lists = filter.lists.map((l) => (l === from ? (to ?? "Inbox") : l));
      saveFilter(key, { ...filter, lists: [...new Set(lists)] });
    } catch {
      continue;
    }
  }
  if (kept === null) return;
  if (to) stored.set(filterKey("", to), kept);
  localStorage.removeItem(own);
}
export const effectiveDate = (x: Item) => x.date || x.data.due || "";
export function matchesFilter(x: Item, f: TaskFilter, today: string) {
  if (f.lists.length && !f.lists.includes(x.data.list ?? "")) return false;
  if (f.prio && String(x.data.priority ?? 0) !== f.prio) return false;
  const day = effectiveDate(x);
  switch (f.due) {
    case "overdue":
      return !x.data.done && !!day && day < today;
    case "today":
      return day === today;
    case "tomorrow":
      return day === shift(today, 1);
    case "week":
      return day >= today && day <= shift(today, 6);
    case "none":
      return !day;
    default:
      return true;
  }
}
export function sortTasks(a: Item, b: Item, sort: string) {
  const byDue =
    (effectiveDate(a) || "z").localeCompare(effectiveDate(b) || "z") ||
    (a.data.time || "z").localeCompare(b.data.time || "z");
  const cmp =
    sort === "manual"
      ? manualOrder(a, b)
      : sort === "priority"
        ? (b.data.priority ?? 0) - (a.data.priority ?? 0)
        : sort === "title"
          ? a.title.localeCompare(b.title)
          : sort === "estimate"
            ? (a.data.minutes ?? 0) - (b.data.minutes ?? 0)
            : sort === "deadline"
              ? (a.data.due || "z").localeCompare(b.data.due || "z")
              : 0;
  return cmp || byDue || a.id - b.id;
}

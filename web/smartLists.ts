import {
  blankFilter,
  dueOptions,
  matchesFilter,
  sortOptions,
  type TaskFilter,
} from "./taskFilter";
import { shift, type Item, type SmartList } from "./model";

export const defaultSmartLists: SmartList[] = [
  {
    id: "tomorrow",
    name: "Tomorrow",
    icon: "calendar-clock",
    filter: { ...blankFilter, due: "tomorrow" },
  },
  {
    id: "week",
    name: "Next 7 days",
    icon: "calendar-range",
    filter: { ...blankFilter, due: "week" },
  },
];
export const todaySmartList: SmartList = {
  id: "today",
  name: "Due today",
  icon: "calendar-check",
  filter: { ...blankFilter, due: "today" },
};
export const storedSmartLists = (lists: SmartList[]) =>
  lists.filter((l) => l.id !== todaySmartList.id);
export const getSmartLists = (items: Item[]): SmartList[] => [
  todaySmartList,
  ...storedSmartLists(
    items.find((x) => x.kind === "settings")?.data.smartLists ??
      defaultSmartLists,
  ),
];
export const smartCount = (items: Item[], filter: TaskFilter, today: string) =>
  items.filter(
    (x) => x.kind === "task" && !x.data.done && matchesFilter(x, filter, today),
  ).length;
export function describeFilter(f: TaskFilter) {
  const parts = [
    f.lists.length ? f.lists.join(", ") : "",
    f.prio
      ? f.prio === "0"
        ? "No priority"
        : ["", "Low", "Medium", "High"][Number(f.prio)] + " priority"
      : "",
    dueOptions.find((o) => o.value === f.due)?.chip ?? "",
    f.sort !== "manual"
      ? "sorted by " +
        (sortOptions.find((o) => o.value === f.sort)?.label.toLowerCase() ?? "")
      : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "All tasks";
}
export function uniqueName(name: string, lists: SmartList[], except?: string) {
  const clean = name.trim();
  return (
    clean.length >= 1 &&
    clean.length <= 60 &&
    !lists.some(
      (l) => l.id !== except && l.name.toLowerCase() === clean.toLowerCase(),
    )
  );
}
export function addDateFor(filter: TaskFilter | undefined, today: string) {
  if (!filter) return undefined;
  if (filter.due === "tomorrow") return shift(today, 1);
  return filter.due === "none" || !filter.due ? "" : today;
}

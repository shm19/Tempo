import { shift, type Item } from "./model";

export function focusDays(
  items: Item[],
  end: string,
  list = "",
  priority = "",
) {
  const days = Array.from({ length: 7 }, (_, i) => ({
    date: shift(end, i - 6),
    focus: 0,
    groups: new Map<string, { minutes: number; sessions: Item[] }>(),
  }));
  const byDate = new Map(days.map((day) => [day.date, day]));
  const tasks = new Map(
    items.filter((item) => item.kind === "task").map((task) => [task.id, task]),
  );
  for (const item of items) {
    if (item.kind !== "focus") continue;
    const day = byDate.get(item.date);
    if (!day) continue;
    const task = tasks.get(item.data.taskId ?? -1);
    const name = item.data.list ?? task?.data.list ?? "";
    if (list && name !== list) continue;
    if (priority && (!task || String(task.data.priority ?? 0) !== priority))
      continue;
    const minutes = item.data.minutes ?? 0;
    day.focus += minutes;
    const group = day.groups.get(name) ?? { minutes: 0, sessions: [] };
    group.minutes += minutes;
    group.sessions.push(item);
    day.groups.set(name, group);
  }
  return days;
}

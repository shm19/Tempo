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
    if (list && (item.data.list ?? task?.data.list ?? "") !== list) continue;
    if (priority && (!task || String(task.data.priority ?? 0) !== priority))
      continue;
    day.focus += item.data.minutes ?? 0;
  }
  return days;
}

import { habitDue, habitCount, shift, type Item } from "./model";

const week = (end: string) =>
  Array.from({ length: 7 }, (_, i) => shift(end, i - 6));
const sum = (items: Item[]) =>
  items.reduce((total, item) => total + (item.data.minutes ?? 0), 0);
function routine(h: Item, dates: string[], today: string) {
  const eligible = dates.filter((date) => habitDue(h, date));
  const goal = h.data.goal || 1;
  const checks = eligible.filter((date) => habitCount(h, date) >= goal).length;
  const missed = eligible.filter(
    (date) => date < today && habitCount(h, date) < goal,
  );
  const pending = eligible.includes(today) && habitCount(h, today) < goal;
  return { checks, total: eligible.length, missed, pending, goal };
}

export function summarize(
  items: Item[],
  end: string,
  list = "",
  priority = "",
  today = end,
) {
  const dates = week(end);
  const previous = week(shift(end, -7));
  const habits = items
    .filter((x) => x.kind === "habit")
    .map((item) => ({
      item,
      ...routine(item, dates, today),
      previous: routine(item, previous, today),
    }))
    .filter((h) => h.total || h.previous.total);
  const taskMap = new Map(
    items.filter((x) => x.kind === "task").map((t) => [t.id, t]),
  );
  const listOf = (x: Item) =>
    x.data.list ?? taskMap.get(x.data.taskId ?? -1)?.data.list ?? "";
  const matches = (x: Item) => {
    if (list && listOf(x) !== list) return false;
    if (!priority) return true;
    const task = x.kind === "task" ? x : taskMap.get(x.data.taskId ?? -1);
    return !!task && String(task.data.priority ?? 0) === priority;
  };
  const filtered = Array.from(taskMap.values()).filter(matches);
  const tasks = filtered.filter((t) => dates.includes(t.date));
  const completed = filtered.filter(
    (t) => t.data.done && dates.includes(t.data.completedOn || t.date),
  );
  const records = items
    .filter(
      (x) =>
        (x.kind === "focus" || x.kind === "activity") &&
        dates.includes(x.date) &&
        matches(x),
    )
    .sort((a, b) => (a.data.time || "").localeCompare(b.data.time || ""));
  const days = dates.map((date) => {
    const scheduled = tasks.filter((t) => t.date === date);
    const logs = records.filter((x) => x.date === date);
    return {
      date,
      logs,
      completed: completed.filter(
        (t) => (t.data.completedOn || t.date) === date,
      ),
      planned: sum(scheduled),
      scheduled,
      actual: sum(logs),
      mood: items.find((x) => x.kind === "journal" && x.date === date)?.data
        .mood,
      checks: habits.filter((h) => habitCount(h.item, date) >= h.goal).length,
      possible: habits.filter((h) => habitDue(h.item, date)).length,
    };
  });
  const groups = new Map<
    string,
    { name: string; planned: number; actual: number }
  >();
  for (const x of [...tasks, ...records]) {
    const name = listOf(x);
    const row = groups.get(name) ?? { name, planned: 0, actual: 0 };
    row[x.kind === "task" ? "planned" : "actual"] += x.data.minutes ?? 0;
    if (row.planned || row.actual) groups.set(name, row);
  }
  const byList = Array.from(groups.values()).sort(
    (a, b) => b.actual - a.actual || b.planned - a.planned,
  );
  const checks = habits.reduce((n, h) => n + h.checks, 0);
  const total = habits.reduce((n, h) => n + h.total, 0);
  return {
    days,
    habits,
    byList,
    checks,
    total,
    tasks: tasks.length,
    done: tasks.filter((x) => x.data.done).length,
    focus: sum(records.filter((x) => x.kind === "focus")),
    actual: sum(records),
    planned: sum(tasks),
    rate: total ? Math.round((checks / total) * 100) : null,
  };
}

export type Kind =
  | "workoutMove"
  | "workoutGroup"
  | "workoutDay"
  | "foodRecipe"
  | "foodDay"
  | "expense"
  | "task"
  | "journal"
  | "note"
  | "habit"
  | "focus"
  | "activity"
  | "settings";
export type ExpenseCategory = {
  name: string;
  icon?: string;
  limit?: number;
  warnAt?: number;
  keywords?: string[];
};
export type ListSlot = { name: string; slot: number };
export type SmartList = {
  id: string;
  name: string;
  icon: string;
  filter: import("./taskFilter").TaskFilter;
};
export type Ingredient = { name: string; amount: string };
export type FoodMeal = {
  recipeId?: number;
  name: string;
  portions: number;
  protein?: number;
  eaten: boolean;
  atHome?: boolean;
};
export type ProteinSource = { name: string; protein: number };
export type WorkoutEquipment = "dumbbell" | "bodyweight" | "band";
export type WorkoutSet = {
  reps: number;
  load?: number;
  band?: "Light" | "Medium" | "Heavy";
};
export type WorkoutExercise = {
  moveId: number;
  name: string;
  equipment: WorkoutEquipment;
  sets: WorkoutSet[];
};
export type HabitAutomation = "journal" | "workout" | "expenses" | "homeFood";
export type Data = {
  tags?: string[];
  automation?: HabitAutomation;
  automaticExcluded?: string[];
  automaticDates?: string[];
  equipment?: WorkoutEquipment;
  moveIds?: number[];
  repeatFrom?: string;
  groupId?: number;
  rest?: true;
  completed?: boolean;
  duration?: number;
  exercises?: WorkoutExercise[];
  servings?: number;
  protein?: number;
  ingredients?: Ingredient[];
  recipeSteps?: string[];
  lunch?: FoodMeal;
  dinner?: FoodMeal;
  sources?: ProteinSource[];
  qty?: number;
  amount?: number;
  category?: string;
  note?: string;
  expenseCategories?: ExpenseCategory[];
  noSpendDays?: string[];
  position?: string;
  priority?: number;
  defaultPriority?: number;
  defaultDate?: string;
  defaultList?: string;
  repeat?: "daily" | "weekly" | "monthly";
  weekdays?: number[];
  monthDay?: number;
  monthCal?: "gregorian" | "shamsi";
  calendar?: "gregorian" | "shamsi";
  timeZone?: string;
  lead?: number;
  due?: string;
  reminder?: string;
  list?: string;
  done?: boolean;
  completedOn?: string;
  time?: string;
  minutes?: number;
  pinned?: boolean;
  steps?: { title: string; done: boolean }[];
  body?: string;
  media?: number[];
  mood?: number;
  days?: string[];
  icon?: string;
  frequency?: "daily" | "weekly";
  goal?: number;
  habitReminder?: string;
  progress?: Record<string, number>;
  taskId?: number;
  journalTemplate?: string;
  breakMinutes?: number;
  lists?: string[];
  listIcons?: Record<string, string>;
  listOrder?: ListSlot[];
  smartLists?: SmartList[];
};
export type Draft = { kind: Kind; date: string; title: string; data: Data };
export type Item = Draft & { id: number; version?: number };
export type Props = {
  items: Item[];
  today: string;
  put: (x: Draft | Item) => Promise<Item>;
  edit: (x: Item | Draft, opened?: () => void) => void;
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
export const minutes = (n: number) =>
  n >= 60
    ? Math.floor(n / 60) + "h " + (n % 60 ? (n % 60) + "m" : "")
    : n + "m";
export const faces = ["😞", "🙁", "😐", "🙂", "😄"];
export const moods = ["Rough", "Low", "Okay", "Good", "Great"];
export const fallbackList = "Inbox";
const defaultOrder: ListSlot[] = [
  fallbackList,
  "Hobbies",
  "Soul",
  "Career",
  "Work",
  "Buying list",
].map((name, slot) => ({ name, slot }));

export function getListSlots(items: Item[]): ListSlot[] {
  const prefs = items.find((x) => x.kind === "settings")?.data;
  const order = [...(prefs?.listOrder ?? defaultOrder)];
  if (!order.some((l) => l.name === fallbackList))
    order.unshift(defaultOrder[0]);
  const known = new Set(order.map((l) => l.name));
  let slot = Math.max(defaultOrder.length - 1, ...order.map((l) => l.slot));
  for (const name of [
    ...(prefs?.lists ?? []),
    ...items.flatMap((x) => (x.data.list ? [x.data.list] : [])),
  ]) {
    if (known.has(name)) continue;
    known.add(name);
    order.push({ name, slot: ++slot });
  }
  return order;
}
export const getLists = (items: Item[]) =>
  getListSlots(items).map((l) => l.name);

export function habitDue(h: Item, date: string) {
  if (h.data.days?.includes(date)) return true;
  if (date < h.date) return false;
  if (h.data.frequency === "weekly")
    return !!h.data.weekdays?.includes(new Date(date + "T12:00").getDay());
  return true;
}
export function habitDays(h: Item) {
  return [
    ...new Set([...(h.data.days ?? []), ...(h.data.automaticDates ?? [])]),
  ];
}
export function habitCount(h: Item, d: string) {
  return h.data.days?.includes(d) || h.data.automaticDates?.includes(d)
    ? h.data.goal || 1
    : h.data.progress?.[d] || 0;
}
export function changeDay(h: Item, d: string, delta = 1): Item {
  if (!habitDue(h, d)) return h;
  const goal = h.data.goal || 1;
  const current = habitCount(h, d);
  const next = current === goal && delta > 0 ? 0 : Math.max(0, current + delta);
  const days = (h.data.days || []).filter((x) => x !== d);
  const progress = { ...h.data.progress };
  delete progress[d];
  if (next >= goal) days.push(d);
  else if (next) progress[d] = next;
  const data = { ...h.data, days };
  if (h.data.automation) {
    const excluded = new Set(h.data.automaticExcluded);
    if (next < goal) excluded.add(d);
    else excluded.delete(d);
    data.automaticExcluded = [...excluded];
    delete data.automaticDates;
  }
  if (Object.keys(progress).length) data.progress = progress;
  else delete data.progress;
  return { ...h, data };
}
export function normalizeGoal(data: Data) {
  const progress = { ...data.progress };
  const days = [...(data.days || [])];
  for (const [d, n] of Object.entries(progress))
    if (n >= (data.goal || 1)) {
      days.push(d);
      delete progress[d];
    }
  return {
    ...data,
    days,
    progress: Object.keys(progress).length ? progress : undefined,
  };
}
export function taskDraft(title: string, date: string, list: string): Draft {
  return { kind: "task", title, date, data: { list, done: false } };
}
export function taskDefaults(items: Item[]) {
  const prefs = items.find((x) => x.kind === "settings")?.data;
  return {
    defaultPriority: prefs?.defaultPriority ?? 0,
    defaultDate: prefs?.defaultDate ?? "today",
    defaultList:
      prefs?.defaultList && getLists(items).includes(prefs.defaultList)
        ? prefs.defaultList
        : "Inbox",
  };
}
export function newTask(items: Item[], today: string, list?: string) {
  const { defaultDate, defaultPriority, defaultList } = taskDefaults(items);
  const date =
    defaultDate === "none"
      ? ""
      : defaultDate === "tomorrow"
        ? shift(today, 1)
        : defaultDate === "nextWeek"
          ? shift(today, 7)
          : today;
  const task = taskDraft("", date, list || defaultList);
  if (defaultPriority) task.data.priority = defaultPriority;
  return task;
}
export function journalFor(items: Item[], date: string): Draft | Item {
  return (
    items.find((x) => x.kind === "journal" && x.date === date) ?? {
      kind: "journal",
      title: "",
      date,
      data: {
        body:
          items.find((x) => x.kind === "settings")?.data.journalTemplate ?? "",
      },
    }
  );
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

export function moveToDate(item: Item, date: string): Item {
  return reschedule({
    ...item,
    date,
    data: {
      ...item.data,
      monthDay: date === item.date ? item.data.monthDay : undefined,
    },
  });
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

export function afterEdit(original: Item, change: Item, saved?: Item): Item {
  if (!saved || saved.id !== original.id) return change;
  const data = { ...saved.data };
  for (const k of new Set([
    ...Object.keys(original.data),
    ...Object.keys(change.data),
  ]) as Set<keyof Data>) {
    if (original.data[k] !== change.data[k])
      Object.assign(data, { [k]: change.data[k] });
  }
  return reschedule({
    ...saved,
    date: change.date === original.date ? saved.date : change.date,
    data,
  });
}

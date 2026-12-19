import { expect, it } from "vitest";
import { withAutomaticHabits } from "./automaticHabits";
import { stats } from "./Habits";
import {
  changeDay,
  habitCount,
  type Data,
  type HabitAutomation,
  type Item,
  type Kind,
} from "./model";

const today = "2026-12-19";
const yesterday = "2026-12-18";
function habit(automation: HabitAutomation, id = 100): Item {
  return {
    id,
    title: automation,
    kind: "habit",
    date: yesterday,
    data: { automation, days: [] },
  };
}
function activity(kind: Kind, data: Data, date = today): Item {
  return { id: 1, title: kind, kind, date, data };
}
it("checks in the four linked habits only from the matching finished activity dates", () => {
  const [journal, workout, expenses, food] = withAutomaticHabits(
    [
      habit("journal", 10),
      habit("workout", 11),
      habit("expenses", 12),
      habit("homeFood", 13),
      activity("journal", { body: "Entry" }, yesterday),
      activity("expense", { amount: 500 }),
      activity("workoutDay", { completed: true, exercises: [] }, yesterday),
      activity("workoutDay", { completed: false, exercises: [] }),
      activity(
        "foodDay",
        { lunch: { name: "Eating out", eaten: true, portions: 1 } },
        yesterday,
      ),
      activity("foodDay", {
        lunch: { name: "Soup", eaten: true, portions: 1, atHome: true },
        dinner: { name: "Eating out", eaten: true, portions: 1 },
      }),
    ],
    today,
  );
  expect(habitCount(journal, yesterday)).toBe(1);
  expect(habitCount(workout, yesterday)).toBe(1);
  expect(habitCount(workout, today)).toBe(0);
  expect(habitCount(expenses, today)).toBe(1);
  expect(habitCount(food, yesterday)).toBe(0);
  expect(habitCount(food, today)).toBe(1);
});
it("keeps a manual uncheck after rebuilding the habit and lets the owner recheck it", () => {
  const source = activity("journal", { body: "Some text" });
  const [auto] = withAutomaticHabits([habit("journal"), source], today);
  const unchecked = changeDay(auto, today);
  expect(unchecked.data.automaticExcluded).toEqual([today]);
  const [again] = withAutomaticHabits([unchecked, source], today);
  expect(habitCount(again, today)).toBe(0);
  const rechecked = changeDay(again, today);
  expect(rechecked.data.automaticExcluded).toEqual([]);
  expect(habitCount(rechecked, today)).toBe(1);
});
it("ignores activity on days a weekly habit is not due", () => {
  const weekly: Item = {
    ...habit("journal"),
    date: "2026-12-01",
    data: {
      automation: "journal",
      days: [],
      frequency: "weekly",
      weekdays: [1],
    },
  };
  const [auto] = withAutomaticHabits(
    [
      weekly,
      activity("journal", { body: "Sunday" }, "2026-12-13"),
      activity("journal", { body: "Monday" }, "2026-12-14"),
    ],
    today,
  );
  expect(auto.data.automaticDates).toEqual(["2026-12-14"]);
});
it("ignores activity before the habit start and on future dates", () => {
  const [auto] = withAutomaticHabits(
    [
      habit("journal"),
      activity("journal", { body: "Old" }, "2026-12-10"),
      activity("journal", { body: "Later" }, "2026-12-25"),
      activity("journal", { body: "Now" }, today),
    ],
    today,
  );
  expect(auto.data.automaticDates).toEqual([today]);
});
it("counts purchase payment dates as spending", () => {
  const [auto] = withAutomaticHabits(
    [
      habit("expenses"),
      activity(
        "purchase",
        {
          payments: [
            { date: yesterday, qty: 1, unit: 100 },
            { date: today, qty: 1, unit: 100 },
          ],
        } as unknown as Data,
        "2026-12-01",
      ),
    ],
    today,
  );
  expect([...(auto.data.automaticDates ?? [])].sort()).toEqual([
    yesterday,
    today,
  ]);
});
it("completes a habit with several check-ins a day from one activity", () => {
  const counted = {
    ...habit("journal"),
    data: { automation: "journal" as const, days: [], goal: 3 },
  };
  const [auto] = withAutomaticHabits(
    [counted, activity("journal", { body: "x" })],
    today,
  );
  expect(habitCount(auto, today)).toBe(3);
  expect(habitCount(auto, yesterday)).toBe(0);
});
it("feeds the streak and totals from automatic dates", () => {
  const [auto] = withAutomaticHabits(
    [
      habit("journal"),
      activity("journal", { body: "a" }, yesterday),
      activity("journal", { body: "b" }, today),
    ],
    today,
  );
  const result = stats(auto, "2026-12-01", today);
  expect(result.streak).toBe(2);
  expect(result.total).toBe(2);
  expect(result.checked).toEqual([yesterday, today]);
});

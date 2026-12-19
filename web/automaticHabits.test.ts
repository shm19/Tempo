import { expect, it } from "vitest";
import { withAutomaticHabits } from "./automaticHabits";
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

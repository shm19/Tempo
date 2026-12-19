import { habitDue, type HabitAutomation, type Item } from "./model";
import { mealSlots } from "./food";
import { isOrder } from "./purchases";

export const automationLabels: Record<HabitAutomation, string> = {
  journal: "Checks in when you save a journal entry.",
  workout: "Checks in when you finish a workout.",
  expenses: "Checks in when you log an expense or purchase.",
  homeFood: "Checks in when you mark a home meal eaten.",
};

export function withAutomaticHabits(items: Item[], today: string): Item[] {
  const dates: Record<HabitAutomation, Set<string>> = {
    journal: new Set(),
    workout: new Set(),
    expenses: new Set(),
    homeFood: new Set(),
  };
  for (const item of items) {
    if (item.kind === "journal") dates.journal.add(item.date);
    if (item.kind === "workoutDay" && item.data.completed && !item.data.rest)
      dates.workout.add(item.date);
    if (item.kind === "expense") dates.expenses.add(item.date);
    if (isOrder(item))
      item.data.payments.forEach((payment) => dates.expenses.add(payment.date));
    if (
      item.kind === "foodDay" &&
      mealSlots.some((slot) => {
        const meal = item.data[slot];
        return (
          meal?.eaten &&
          (meal.atHome ?? meal.name.trim().toLowerCase() !== "eating out")
        );
      })
    )
      dates.homeFood.add(item.date);
  }
  return items.map((item) => {
    const source = item.kind === "habit" && item.data.automation;
    if (!source) return item;
    const excluded = new Set(item.data.automaticExcluded);
    const automaticDates = [...dates[source]].filter(
      (date) =>
        date <= today &&
        date >= item.date &&
        habitDue(item, date) &&
        !excluded.has(date),
    );
    return { ...item, data: { ...item.data, automaticDates } };
  });
}

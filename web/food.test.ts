import { expect, it } from "vitest";
import { gregorianCalendar, shamsiCalendar } from "./calendar";
import { isEatingOut, isHomeMeal, weekStart } from "./food";

it("starts the week on the calendar's first day", () => {
  expect(weekStart("2026-12-19", gregorianCalendar.weekOffset)).toBe(
    "2026-12-14",
  );
  expect(weekStart("2026-12-19", shamsiCalendar.weekOffset)).toBe("2026-12-19");
  expect(weekStart("2026-12-18", shamsiCalendar.weekOffset)).toBe("2026-12-12");
});
it("detects eating out from the home flag and still reads older meals", () => {
  const meal = { name: "Pizza", portions: 1, eaten: true };
  expect(isEatingOut({ ...meal, atHome: false })).toBe(true);
  expect(isEatingOut({ ...meal, atHome: true })).toBe(false);
  expect(isEatingOut({ ...meal, atHome: false, recipeId: 3 })).toBe(false);
  expect(isHomeMeal({ ...meal, name: " Eating out " })).toBe(false);
  expect(isHomeMeal(meal)).toBe(true);
});

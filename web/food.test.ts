import { expect, it } from "vitest";
import { gregorianCalendar, shamsiCalendar } from "./calendar";
import { isEatingOut, isHomeMeal, planGroceries, weekStart } from "./food";
import type { Order } from "./purchases";

const today = "2026-12-19";
function order(title: string, quantity = 1, paid = 0, id = 1): Order {
  return {
    id,
    version: 1,
    kind: "purchase",
    title,
    date: today,
    data: {
      productId: "p" + id,
      category: "Groceries",
      priority: 0,
      quantity,
      payments: paid ? [{ date: today, qty: paid, unit: 100 }] : [],
    },
  };
}
const rice = { name: "Rice", amount: "300 g" };

it("skips an ingredient with an open order of the same title whatever its body", () => {
  const existing = {
    ...order("  rice "),
    data: { ...order("x").data, body: "Other · 1 kg" },
  };
  const plan = planGroceries(
    [rice, { name: "Broccoli", amount: "400 g" }],
    [existing],
    "Stew",
    today,
  );
  expect(plan.existing).toBe(1);
  expect(plan.create.map((d) => d.title)).toEqual(["Broccoli"]);
  expect(plan.create[0].data.body).toBe("Stew · 400 g");
});
it("creates again when the earlier order is fully bought and ignores repeats in one list", () => {
  const plan = planGroceries(
    [rice, { name: "RICE", amount: "1 kg" }],
    [order("Rice", 1, 1)],
    "Stew",
    today,
  );
  expect(plan.create).toHaveLength(1);
  expect(plan.existing).toBe(1);
  expect(plan.create[0].data).toMatchObject({ productId: "p1" });
});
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

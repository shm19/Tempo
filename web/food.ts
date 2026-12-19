import { catalog, newOrder, remaining, type Order } from "./purchases";
import {
  shift,
  type Draft,
  type FoodMeal,
  type Ingredient,
  type Item,
  type ProteinSource,
} from "./model";
export type { Ingredient } from "./model";
export type RecipeData = {
  servings: number;
  protein?: number;
  ingredients: Ingredient[];
  recipeSteps: string[];
};
export type FoodRecipe = Item & { kind: "foodRecipe"; data: RecipeData };
export type MealSlot = "lunch" | "dinner";
export type DayData = Partial<Record<MealSlot, FoodMeal>> & {
  sources: ProteinSource[];
};
export const mealSlots = ["lunch", "dinner"] as const;
export const mealNames = { lunch: "Lunch", dinner: "Dinner" };
export const weekStart = (day: string, weekOffset: (day: string) => number) =>
  shift(day, -weekOffset(day));
export const isHomeMeal = (meal: FoodMeal) =>
  meal.atHome ?? meal.name.trim().toLowerCase() !== "eating out";
export const isEatingOut = (meal: FoodMeal) =>
  !meal.recipeId && !isHomeMeal(meal);
const normalize = (value: string) => value.trim().toLocaleLowerCase();
export function planGroceries(
  ingredients: Ingredient[],
  orders: Order[],
  recipeTitle: string,
  today: string,
) {
  const open = new Set(orders.filter(remaining).map((o) => normalize(o.title)));
  const saved = catalog(orders);
  const create: Draft[] = [];
  let existing = 0;
  for (const { name, amount } of ingredients) {
    const key = normalize(name);
    if (open.has(key)) {
      existing++;
      continue;
    }
    open.add(key);
    const match = saved.find((r) => normalize(r.order.title) === key);
    const { id: _, ...draft } = newOrder(today, name, "Groceries", match);
    create.push({
      ...draft,
      data: { ...draft.data, body: recipeTitle + " · " + amount },
    });
  }
  return { create, existing };
}
export function eatenProtein(day: DayData) {
  const eaten = mealSlots
    .map((slot) => day[slot])
    .filter((meal): meal is FoodMeal => !!meal?.eaten);
  const known =
    eaten.reduce((sum, m) => sum + (m.protein ?? 0), 0) +
    day.sources.reduce((sum, s) => sum + s.protein, 0);
  return {
    grams: Math.round(known * 10) / 10,
    unknown: eaten.filter((m) => m.protein === undefined).length,
  };
}
export const proteinLabel = (n: number | undefined) =>
  n === undefined
    ? "Protein unknown"
    : n.toLocaleString(undefined, { maximumFractionDigits: 1 }) + " g";
export const isRecipe = (x: Item): x is FoodRecipe => x.kind === "foodRecipe";

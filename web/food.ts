import {
  shift,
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
export const weekStart = (day: string) =>
  shift(day, -((new Date(day + "T12:00").getDay() + 6) % 7));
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

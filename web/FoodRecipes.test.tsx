import { useRef, useState } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { SaveGuard } from "./Autosave";
import { Confirmations } from "./Feedback";
import { FoodRecipes } from "./FoodRecipes";
import type { FoodRecipe, Ingredient } from "./food";
import type { Draft, Item } from "./model";

const today = "2026-12-19";
const recipe: FoodRecipe = {
  id: 1,
  version: 1,
  kind: "foodRecipe",
  title: "Chicken and rice",
  date: today,
  data: {
    servings: 4,
    protein: 35,
    ingredients: [
      { name: "Rice", amount: "300 g" },
      { name: "Broccoli", amount: "400 g" },
    ],
    recipeSteps: ["Rinse the rice", "Roast the broccoli"],
  },
};
function mount(
  recipes: FoodRecipe[],
  addGroceries = vi.fn(async (_: Ingredient[], _recipeTitle: string) => 1),
) {
  const write = vi.fn(async (draft: Draft | Item) => ({
    ...draft,
    id: "id" in draft ? draft.id : 5,
    version: 2,
  }));
  function Harness() {
    const [rows, set] = useState(recipes);
    const guard: SaveGuard = useRef(null);
    return (
      <Confirmations>
        <FoodRecipes
          recipes={rows}
          today={today}
          guard={guard}
          put={async (draft) => {
            const saved = await write(draft);
            set((current) => [
              ...current.filter((r) => r.id !== saved.id),
              saved as FoodRecipe,
            ]);
            return saved;
          }}
          addGroceries={addGroceries}
        />
      </Confirmations>
    );
  }
  render(<Harness />);
  return { write, addGroceries };
}
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label, { exact: true }), {
    target: { value },
  });

it("saves a new recipe with multiple numbered steps in order", async () => {
  const { write } = mount([]);
  click("Recipe");
  fill("Recipe name", "Turkey stew");
  click("Add step");
  fill("Step 1", "Brown the turkey");
  click("Add step");
  fill("Step 2", "Add and simmer the lentils");
  click("Save recipe");
  await screen.findByRole("heading", { name: "Edit recipe" });
  expect(write).toHaveBeenCalledTimes(1);
  expect(write).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "Turkey stew",
      data: expect.objectContaining({
        recipeSteps: ["Brown the turkey", "Add and simmer the lentils"],
      }),
    }),
  );
});

it("only sends checked ingredients and retains the review on a failed save", async () => {
  const { addGroceries } = mount(
    [recipe],
    vi
      .fn<(ingredients: Ingredient[]) => Promise<number>>()
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValueOnce(1),
  );
  click("Review ingredients for Buying List");
  const panel = within(screen.getByRole("region", { name: "Recipe details" }));
  fireEvent.click(panel.getByRole("checkbox", { name: /Broccoli/ }));
  click("Add selected to Buying List");
  await screen.findByText("Offline");
  const expected = [{ name: "Rice", amount: "300 g" }];
  expect(addGroceries).toHaveBeenNthCalledWith(1, expected, recipe.title);
  expect(
    (panel.getByRole("checkbox", { name: /Broccoli/ }) as HTMLInputElement)
      .checked,
  ).toBe(false);
  click("Add selected to Buying List");
  await waitFor(() =>
    expect(addGroceries).toHaveBeenNthCalledWith(2, expected, recipe.title),
  );
  await screen.findByText("1 ingredient added to Buying List.");
});

it("says nothing was added when every ingredient is already on the list", async () => {
  mount(
    [recipe],
    vi.fn(async (_: Ingredient[], _title: string) => 0),
  );
  click("Review ingredients for Buying List");
  click("Add selected to Buying List");
  await screen.findByText("Ingredients are already on the Buying List.");
  expect(screen.queryByText(/added to Buying List/)).toBeNull();
});

import { useRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { SaveGuard } from "./Autosave";
import { Confirmations } from "./Feedback";
import { FoodRecipes } from "./FoodRecipes";
import type { FoodRecipe } from "./food";
import type { Draft, Item } from "./model";

const today = "2026-12-19";
function mount(recipes: FoodRecipe[]) {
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
        />
      </Confirmations>
    );
  }
  render(<Harness />);
  return { write };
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

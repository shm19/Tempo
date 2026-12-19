import { useLayoutEffect, useRef, useState } from "react";
import { ChevronRight, Plus, ShoppingBag, X } from "lucide-react";
import { useAutosave, type Proceed, type SaveGuard } from "./Autosave";
import { Alert, useConfirm } from "./Feedback";
import type { FoodRecipe, Ingredient, RecipeData } from "./food";
import type { Draft, Item } from "./model";
import "./FoodRecipes.css";

type Props = {
  recipes: FoodRecipe[];
  today: string;
  put: (item: Draft | Item) => Promise<Item>;
  guard: SaveGuard;
  addGroceries: (
    ingredients: Ingredient[],
    recipeTitle: string,
  ) => Promise<number>;
  plan?: (recipe: FoodRecipe) => void;
};
type Form = {
  title: string;
  servings: string;
  protein: string;
  ingredients: Ingredient[];
  steps: string[];
};
const emptyIngredient = { name: "", amount: "" };
const maxRecipeRows = 100;

export function FoodRecipes(props: Props) {
  const [target, choose] = useState<number | "new" | null>(
    props.recipes[0]?.id ?? null,
  );
  const selected = props.recipes.find((r) => r.id === target);
  const open = (next: number | "new" | null) => {
    if (target === next) return;
    const update = () => choose(next);
    if (props.guard.current) props.guard.current(update);
    else update();
  };

  return (
    <div className="foodRecipes">
      <section className="foodRecipeIndex" aria-label="Recipe library">
        <div className="flex foodRecipeHeading">
          <h2 className="grow">Recipes</h2>
          <button className="secondary" onClick={() => open("new")}>
            <Plus /> Recipe
          </button>
        </div>
        {props.recipes.map((r) => (
          <button
            className="foodRecipeRow"
            type="button"
            key={r.id}
            aria-pressed={r.id === target}
            onClick={() => open(r.id)}
          >
            <span className="grow">
              <strong>{r.title}</strong>
              <small>
                {r.data.servings}{" "}
                {r.data.servings === 1 ? "serving" : "servings"}
                {r.data.protein !== undefined
                  ? " · " + r.data.protein + " g per serving"
                  : ""}
              </small>
            </span>
            <ChevronRight />
          </button>
        ))}
        {props.recipes.length === 0 && <p>No recipes yet.</p>}
      </section>
      {(selected || target === "new") && (
        <RecipeEditor
          key={target}
          {...props}
          recipe={selected}
          done={(item) => choose(item.id)}
          close={() => choose(null)}
        />
      )}
    </div>
  );
}

function RecipeEditor({
  recipe,
  today,
  guard,
  put,
  addGroceries,
  plan,
  done,
  close,
}: Props & {
  recipe?: FoodRecipe;
  done: (item: Item) => void;
  close: () => void;
}) {
  const [form, set] = useState<Form>(() => ({
    title: recipe?.title ?? "",
    servings: String(recipe?.data.servings ?? 1),
    protein: String(recipe?.data.protein ?? ""),
    ingredients: recipe?.data.ingredients ?? [],
    steps: recipe?.data.recipeSteps ?? [],
  }));
  const first = useRef(form);
  const [review, setReview] = useState<number[] | null>(null);
  const [sending, send] = useState(false);
  const busy = useRef(false);
  const [message, notify] = useState("");
  const [failure, fail] = useState("");
  const ask = useConfirm();
  const change = <K extends keyof Form>(key: K, value: Form[K]) =>
    set((current) => ({ ...current, [key]: value }));
  const ingredients = form.ingredients.map((i) => ({
    name: i.name.trim(),
    amount: i.amount.trim(),
  }));
  const servings = Number(form.servings);
  const protein = form.protein.trim() === "" ? undefined : Number(form.protein);
  const data: RecipeData = {
    servings,
    protein,
    ingredients: ingredients.filter((ingredient) => ingredient.name),
    recipeSteps: form.steps.map((step) => step.trim()).filter(Boolean),
  };
  const issue = !form.title.trim()
    ? "Enter a recipe name."
    : !Number.isInteger(servings) || servings < 1 || servings > 99
      ? "Enter 1 to 99 servings."
      : protein !== undefined &&
          (!Number.isFinite(protein) || protein < 0 || protein > 999)
        ? "Enter protein between 0 and 999 grams per serving."
        : ingredients.some(
              (ingredient) => !!ingredient.name !== !!ingredient.amount,
            )
          ? "Enter a name and amount for each ingredient."
          : "";
  const draft: Draft = {
    title: form.title.trim(),
    date: recipe?.date ?? today,
    kind: "foodRecipe",
    data,
  };
  const autosave = useAutosave({
    revision: form,
    initial: recipe,
    blocked: !recipe,
    validate: () => issue,
    write: (previous) => put(previous ? { ...previous, ...draft } : draft),
  });
  function leave(next: Proceed) {
    if (busy.current) return;
    if (recipe && (!issue || form === first.current)) void autosave.flush(next);
    else if (form === first.current) next();
    else {
      ask({
        title: "Discard unsaved changes?",
        description: recipe
          ? "Your last saved recipe will be kept."
          : "The new recipe has not been saved.",
        action: "Discard",
        accept: next,
      });
    }
  }
  useLayoutEffect(() => {
    guard.current = leave;
    return () => {
      guard.current = null;
    };
  });
  async function saveNew() {
    if (busy.current || issue) return;
    busy.current = true;
    send(true);
    fail("");
    try {
      done(await put(draft));
    } catch (error) {
      fail(error instanceof Error ? error.message : "Could not save recipe.");
    } finally {
      busy.current = false;
      send(false);
    }
  }
  function reviewGroceries() {
    fail("");
    notify("");
    void autosave.flush(() => setReview(data.ingredients.map((_, i) => i)));
  }
  async function sendGroceries() {
    if (!review?.length || busy.current) return;
    busy.current = true;
    send(true);
    fail("");
    try {
      const added = await addGroceries(
        review.map((index) => data.ingredients[index]),
        draft.title,
      );
      setReview(null);
      notify(
        added
          ? added +
              " ingredient" +
              (added === 1 ? "" : "s") +
              " added to Buying List."
          : "Ingredients are already on the Buying List.",
      );
    } catch (error) {
      fail(
        error instanceof Error ? error.message : "Could not add ingredients.",
      );
    } finally {
      busy.current = false;
      send(false);
    }
  }
  return (
    <section className="foodRecipeEditor" aria-label="Recipe details">
      <div className="flex foodRecipeHeading">
        <h2 className="grow">
          {review ? "Review groceries" : recipe ? "Edit recipe" : "New recipe"}
        </h2>
        {!review && (
          <button
            type="button"
            className="iconButton"
            aria-label="Close recipe"
            onClick={() => leave(close)}
          >
            <X />
          </button>
        )}
      </div>
      {review ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void sendGroceries();
          }}
        >
          <p>Uncheck ingredients you already have.</p>
          <fieldset disabled={sending} className="foodRecipeFields">
            {data.ingredients.map((ingredient, i) => (
              <label className="foodGroceryRow" key={i}>
                <input
                  type="checkbox"
                  checked={review.includes(i)}
                  onChange={(e) =>
                    setReview(
                      e.target.checked
                        ? [...review, i]
                        : review.filter((index) => index !== i),
                    )
                  }
                />
                <strong className="grow">{ingredient.name}</strong>
                <small>{ingredient.amount}</small>
              </label>
            ))}
            <div className="flex foodRecipeActions">
              <button
                type="submit"
                className="primary"
                disabled={!review.length}
              >
                <ShoppingBag /> Add selected to Buying List
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setReview(null);
                  fail("");
                }}
              >
                Back to recipe
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!recipe) void saveNew();
          }}
        >
          <fieldset className="foodRecipeFields" disabled={sending}>
            <label>
              Recipe name
              <input
                value={form.title}
                maxLength={120}
                required
                onChange={(e) => change("title", e.target.value)}
              />
            </label>
            <div className="foodRecipeNumbers">
              <label>
                Servings
                <input
                  type="number"
                  min="1"
                  max="99"
                  required
                  value={form.servings}
                  onChange={(e) => change("servings", e.target.value)}
                />
              </label>
              <label>
                Protein per serving (g)
                <input
                  type="number"
                  min="0"
                  max="999"
                  step="any"
                  value={form.protein}
                  onChange={(e) => change("protein", e.target.value)}
                />
              </label>
            </div>
            <section aria-label="Ingredients">
              <h3>Ingredients</h3>
              {form.ingredients.map((ingredient, i) => (
                <div className="foodIngredientRow" key={i}>
                  <input
                    aria-label={"Ingredient " + (i + 1)}
                    placeholder="Ingredient"
                    maxLength={120}
                    value={ingredient.name}
                    onChange={(e) =>
                      change(
                        "ingredients",
                        form.ingredients.map((r, n) =>
                          n === i ? { ...r, name: e.target.value } : r,
                        ),
                      )
                    }
                  />
                  <input
                    aria-label={"Amount for ingredient " + (i + 1)}
                    placeholder="e.g. 300 g"
                    maxLength={80}
                    value={ingredient.amount}
                    onChange={(e) =>
                      change(
                        "ingredients",
                        form.ingredients.map((r, n) =>
                          n === i ? { ...r, amount: e.target.value } : r,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    className="iconButton"
                    aria-label={"Remove ingredient " + (i + 1)}
                    onClick={() =>
                      change(
                        "ingredients",
                        form.ingredients.filter((_, n) => n !== i),
                      )
                    }
                  >
                    <X />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="secondary"
                disabled={form.ingredients.length >= maxRecipeRows}
                onClick={() =>
                  change("ingredients", [...form.ingredients, emptyIngredient])
                }
              >
                <Plus /> Ingredient
              </button>
            </section>
            <section aria-label="Preparation steps">
              <h3>Preparation steps</h3>
              {form.steps.map((step, i) => (
                <div className="foodStep" key={i}>
                  <label className="grow">
                    Step {i + 1}
                    <textarea
                      rows={3}
                      maxLength={4000}
                      value={step}
                      onChange={(e) =>
                        change(
                          "steps",
                          form.steps.map((s, n) =>
                            n === i ? e.target.value : s,
                          ),
                        )
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="iconButton"
                    aria-label={"Remove step " + (i + 1)}
                    onClick={() =>
                      change(
                        "steps",
                        form.steps.filter((_, n) => n !== i),
                      )
                    }
                  >
                    <X />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="secondary"
                disabled={form.steps.length >= maxRecipeRows}
                onClick={() => change("steps", [...form.steps, ""])}
              >
                <Plus /> Add step
              </button>
            </section>
            <div className="flex foodRecipeActions">
              {!recipe && (
                <button type="submit" className="primary" disabled={!!issue}>
                  Save recipe
                </button>
              )}
              {recipe && plan && (
                <button
                  className="secondary"
                  type="button"
                  onClick={() => leave(() => plan(recipe))}
                >
                  Plan a serving
                </button>
              )}
              {recipe && (
                <button
                  type="button"
                  className="primary"
                  disabled={!!issue || !data.ingredients.length}
                  onClick={reviewGroceries}
                >
                  <ShoppingBag /> Review ingredients for Buying List
                </button>
              )}
            </div>
          </fieldset>
        </form>
      )}
      {issue && form.title.trim() && <small>{issue}</small>}
      {recipe && autosave.indicator(close)}
      {failure && <Alert error>{failure}</Alert>}
      {message && <Alert>{message}</Alert>}
    </section>
  );
}

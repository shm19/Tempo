import { useCalendar } from "./CalendarContext";
import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { Alert, useConfirm } from "./Feedback";
import { FoodRecipes } from "./FoodRecipes";
import { Dropdown } from "./Dropdown";
import { SegmentedControl } from "./SegmentedControl";
import { catalog, isOrder, newOrder, remaining } from "./purchases";
import {
  shift,
  type Draft,
  type FoodMeal,
  type Item,
  type ProteinSource,
} from "./model";
import {
  eatenProtein,
  isRecipe,
  mealNames,
  mealSlots,
  proteinLabel,
  weekStart,
  type DayData,
  type FoodRecipe,
  type Ingredient,
  type MealSlot,
} from "./food";
import type { SaveGuard } from "./Autosave";
import "./Food.css";

type Put = (x: Item | Draft, quiet?: boolean) => Promise<Item>;
const options = [
  { value: "week", label: "Week" },
  { value: "recipes", label: "Recipes" },
] as const;
const normalize = (value: string) => value.trim().toLocaleLowerCase();

function MealForm({
  meal,
  plannedRecipe,
  dirty,
  slot,
  recipes,
  save,
  close,
  busy,
}: {
  meal?: FoodMeal;
  dirty: () => void;
  plannedRecipe?: FoodRecipe;
  slot: MealSlot;
  recipes: FoodRecipe[];
  save: (m: FoodMeal | undefined) => void;
  close: () => void;
  busy: boolean;
}) {
  const [choice, choose] = useState(
    meal?.recipeId && recipes.some((r) => r.id === meal.recipeId)
      ? String(meal.recipeId)
      : meal?.name === "Eating out"
        ? "out"
        : !meal && plannedRecipe
          ? String(plannedRecipe.id)
          : "custom",
  );
  const [name, setName] = useState(meal?.name ?? "");
  const [portions, setPortions] = useState(String(meal?.portions ?? 1));
  const [protein, setProtein] = useState(meal?.protein?.toString() ?? "");
  const [atHome, setAtHome] = useState(
    meal?.atHome ?? meal?.name !== "Eating out",
  );
  const [manual, override] = useState(false);
  const [eaten, mark] = useState(meal?.eaten ?? false);
  const recipe = recipes.find((r) => String(r.id) === choice);
  const mealName = recipe
    ? recipe.id === meal?.recipeId
      ? meal.name
      : recipe.title
    : choice === "out"
      ? "Eating out"
      : name.trim();
  const calculated =
    recipe?.data.protein === undefined
      ? undefined
      : Math.round(recipe.data.protein * Number(portions) * 10) / 10;
  return (
    <form
      className="foodForm"
      onChangeCapture={dirty}
      onSubmit={(e) => {
        e.preventDefault();
        if (!mealName) return;
        save({
          name: mealName,
          recipeId: recipe?.id,
          portions: Number(portions),
          protein: protein === "" ? calculated : Number(protein),
          eaten,
          atHome: choice !== "out" && atHome,
        });
      }}
    >
      <div className="foodBetween">
        <h3>{mealNames[slot]}</h3>
        <button type="button" aria-label="Close meal editor" onClick={close}>
          <X size={16} />
        </button>
      </div>
      <Dropdown
        label="Meal source"
        value={choice}
        disabled={busy}
        options={[
          { value: "custom", label: "Custom meal" },
          { value: "out", label: "Eating out" },
          ...recipes.map((r) => ({ value: String(r.id), label: r.title })),
        ]}
        onChange={(v) => {
          choose(v);
          dirty();
          override(false);
          setAtHome(v !== "out");
          setProtein("");
          mark(false);
        }}
      />
      {choice === "custom" && (
        <label>
          Meal name
          <input
            required
            autoFocus
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
      )}
      <div className="foodPair">
        <label>
          Portions
          <input
            type="number"
            min=".25"
            max="20"
            step=".25"
            required
            value={portions}
            onChange={(e) => {
              const value = e.target.value;
              setPortions(value);
              if (
                !manual &&
                meal?.protein !== undefined &&
                choice ===
                  (meal.recipeId
                    ? String(meal.recipeId)
                    : meal.name === "Eating out"
                      ? "out"
                      : "custom")
              )
                setProtein(
                  value
                    ? String(
                        Math.round(
                          ((meal.protein * Number(value)) / meal.portions) * 10,
                        ) / 10,
                      )
                    : "",
                );
            }}
          />
        </label>
        <label>
          Protein total (g)
          <input
            type="number"
            min="0"
            max="9999"
            step=".1"
            placeholder={calculated?.toString() ?? "Unknown"}
            value={protein}
            onChange={(e) => {
              override(true);
              setProtein(e.target.value);
            }}
          />
        </label>
      </div>
      {choice !== "out" && (
        <label className="foodCheck">
          <input
            type="checkbox"
            checked={atHome}
            onChange={(e) => setAtHome(e.target.checked)}
          />
          Home meal
        </label>
      )}
      <label className="foodCheck">
        <input
          type="checkbox"
          checked={eaten}
          onChange={(e) => mark(e.target.checked)}
        />
        Eaten
      </label>
      <div className="flex">
        <button className="primary" disabled={busy || !mealName}>
          Save meal
        </button>
        {meal && (
          <button
            type="button"
            className="ghost"
            onClick={() => save(undefined)}
            disabled={busy}
          >
            Remove meal
          </button>
        )}
      </div>
    </form>
  );
}

function FoodWeek({
  items,
  today,
  put,
  recipes,
  plannedRecipe,
  clearPlan,
  guard,
}: {
  items: Item[];
  today: string;
  put: Put;
  recipes: FoodRecipe[];
  plannedRecipe?: FoodRecipe;
  clearPlan: () => void;
  guard: SaveGuard;
}) {
  const { displayDate, dayOfMonth } = useCalendar();
  const formatDay = (day: string) =>
    displayDate(day, { weekday: "long", month: "short", day: "numeric" });
  const weekday = (day: string) => displayDate(day, { weekday: "short" });
  const [selected, select] = useState(today);
  const [editing, edit] = useState<MealSlot>();
  const [source, setSource] = useState("");
  const [grams, setGrams] = useState("");
  const [sourceIndex, setSourceIndex] = useState<number>();
  const [saving, setSaving] = useState(false);
  const [error, fail] = useState("");
  const writing = useRef(false);
  const [mealDirty, markMealDirty] = useState(false);
  const [sourceDirty, markSourceDirty] = useState(false);
  const ask = useConfirm();
  function leave(next: () => void) {
    if (writing.current) return;
    if (!mealDirty && !sourceDirty) next();
    else
      ask({
        action: "Discard",
        title: "Discard unsaved changes?",
        description: "Your last saved meals and protein will be kept.",
        accept: next,
      });
  }
  useLayoutEffect(() => {
    guard.current = leave;
    return () => {
      guard.current = null;
    };
  });
  const days = Array.from({ length: 7 }, (_, i) =>
    shift(weekStart(selected), i),
  );
  const rows = new Map(
    items.filter((x) => x.kind === "foodDay").map((x) => [x.date, x]),
  );
  const dayData = (day: string): DayData => ({
    ...rows.get(day)?.data,
    sources: rows.get(day)?.data.sources ?? [],
  });
  const current = rows.get(selected),
    data = dayData(selected);
  const total = eatenProtein(data);
  function resetSource() {
    setSource("");
    setGrams("");
    setSourceIndex(undefined);
    markSourceDirty(false);
  }
  function selectDay(day: string, slot?: MealSlot) {
    leave(() => {
      select(day);
      edit(slot);
      markMealDirty(false);
      resetSource();
      fail("");
    });
  }
  async function save(patch: Partial<DayData>, after?: () => void) {
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    fail("");
    try {
      const record = {
        kind: "foodDay",
        title: "Food",
        date: selected,
        data: { ...data, ...patch },
      } as const;
      await put(current ? { ...current, ...record } : record, true);
      after?.();
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e));
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }
  function changeSource(index: number, entry?: ProteinSource) {
    const sources = [...data.sources];
    if (entry) sources.splice(index, index < sources.length ? 1 : 0, entry);
    else sources.splice(index, 1);
    void save({ sources }, resetSource);
  }
  return (
    <div className="foodWeek">
      <div className="foodBetween foodRange">
        <h2>
          {displayDate(days[0], { month: "short", day: "numeric" })} –{" "}
          {displayDate(days[6], {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </h2>
        <div className="flex">
          <button
            className="secondary"
            aria-label="Previous week"
            disabled={saving}
            onClick={() => selectDay(shift(selected, -7))}
          >
            <ChevronLeft />
          </button>
          <button
            className="secondary"
            disabled={saving}
            onClick={() => selectDay(today)}
          >
            Today
          </button>
          <button
            className="secondary"
            aria-label="Next week"
            disabled={saving}
            onClick={() => selectDay(shift(selected, 7))}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      {plannedRecipe && (
        <div className="foodBetween foodRange">
          <p>Choose a lunch or dinner slot for {plannedRecipe.title}.</p>
          <button className="ghost" onClick={clearPlan}>
            Cancel
          </button>
        </div>
      )}
      <div className="foodWeekLayout">
        <div className="foodBoard" aria-label="Weekly meals">
          {days.map((day) => {
            const record = dayData(day),
              actual = eatenProtein(record);
            return (
              <section
                key={day}
                className={
                  "foodColumn" + (day === selected ? " foodSelected" : "")
                }
              >
                <button
                  className="foodDayButton"
                  disabled={saving}
                  aria-pressed={day === selected}
                  aria-label={"Select " + formatDay(day)}
                  onClick={() => selectDay(day)}
                >
                  <span>{weekday(day)}</span>
                  <b>{dayOfMonth(day)}</b>
                </button>
                {mealSlots.map((slot) => {
                  const meal = record[slot];
                  return (
                    <button
                      key={slot}
                      disabled={saving}
                      className={"foodSlot" + (meal ? " foodHasMeal" : "")}
                      onClick={() => selectDay(day, slot)}
                      aria-label={
                        (meal ? "Edit " : "Plan ") +
                        mealNames[slot].toLowerCase() +
                        " on " +
                        formatDay(day)
                      }
                    >
                      <small>{mealNames[slot]}</small>
                      {meal ? (
                        <>
                          <b>{meal.name}</b>
                          <small>
                            {proteinLabel(meal.protein)} ·{" "}
                            {meal.eaten ? "Eaten" : "Planned"}
                          </small>
                        </>
                      ) : (
                        <Plus size={14} />
                      )}
                    </button>
                  );
                })}
                <button
                  className="foodTotal"
                  disabled={saving}
                  onClick={() => selectDay(day)}
                  aria-label={"Protein on " + formatDay(day)}
                >
                  <b>{proteinLabel(actual.grams)}</b>
                  <small>
                    {" "}
                    eaten
                    {actual.unknown ? " · " + actual.unknown + " unknown" : ""}
                  </small>
                </button>
              </section>
            );
          })}
        </div>
        <section className="foodInspector" aria-label="Selected food day">
          <header className="foodBetween">
            <h2>{formatDay(selected)}</h2>
          </header>
          <div className="foodProtein">
            <span>Protein eaten</span>
            <strong>{proteinLabel(total.grams)}</strong>
            {total.unknown > 0 && (
              <small>
                {total.unknown} eaten meal{total.unknown === 1 ? "" : "s"} with
                unknown protein
              </small>
            )}
          </div>
          {error && <Alert error>{error}</Alert>}
          {mealSlots.map((slot) => {
            const m = data[slot];
            return editing === slot ? (
              <MealForm
                plannedRecipe={plannedRecipe}
                dirty={() => markMealDirty(true)}
                key={selected + slot}
                meal={m}
                slot={slot}
                recipes={recipes}
                close={() =>
                  leave(() => {
                    edit(undefined);
                    markMealDirty(false);
                    resetSource();
                  })
                }
                busy={saving}
                save={(next) =>
                  void save({ [slot]: next }, () => {
                    edit(undefined);
                    markMealDirty(false);
                    if (next) clearPlan();
                  })
                }
              />
            ) : (
              <div key={slot} className="foodLine">
                <div>
                  <small>{mealNames[slot]}</small>
                  <strong>{m?.name ?? "Unplanned"}</strong>
                  {m && (
                    <small>
                      {proteinLabel(m.protein)} ·{" "}
                      {m.eaten ? "Eaten" : "Planned"}
                    </small>
                  )}
                </div>
                <div className="flex">
                  {m && (
                    <button
                      className="ghost"
                      disabled={saving}
                      onClick={() =>
                        void save({ [slot]: { ...m, eaten: !m.eaten } })
                      }
                    >
                      {m.eaten ? "Undo eaten" : "Mark eaten"}
                    </button>
                  )}
                  <button
                    className="secondary"
                    disabled={saving}
                    onClick={() => selectDay(selected, slot)}
                  >
                    {m ? "Edit" : "Plan"}
                  </button>
                </div>
              </div>
            );
          })}
          <div className="foodOther">
            <h3>Other protein</h3>
            {data.sources.map((entry, i) => (
              <div className="foodLine" key={i}>
                <span>
                  {entry.name} · {proteinLabel(entry.protein)}
                </span>
                <div className="flex">
                  <button
                    className="ghost"
                    aria-label={"Edit " + entry.name}
                    disabled={saving}
                    onClick={() =>
                      leave(() => {
                        edit(undefined);
                        markMealDirty(false);
                        markSourceDirty(false);
                        setSourceIndex(i);
                        setSource(entry.name);
                        setGrams(String(entry.protein));
                      })
                    }
                  >
                    Edit
                  </button>
                  <button
                    className="ghost"
                    aria-label={"Remove " + entry.name}
                    disabled={saving}
                    onClick={() => changeSource(i)}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ))}
            <form
              className="foodForm"
              onChangeCapture={() => markSourceDirty(true)}
              onSubmit={(e) => {
                e.preventDefault();
                if (source.trim())
                  changeSource(sourceIndex ?? data.sources.length, {
                    name: source.trim(),
                    protein: Number(grams),
                  });
              }}
            >
              <div className="foodPair">
                <label>
                  Source
                  <input
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    placeholder="e.g. Protein shake"
                    maxLength={120}
                    required
                  />
                </label>
                <label>
                  Protein (g)
                  <input
                    value={grams}
                    onChange={(e) => setGrams(e.target.value)}
                    type="number"
                    min=".1"
                    max="999"
                    step=".1"
                    required
                  />
                </label>
              </div>
              <div className="flex">
                <button
                  className="secondary"
                  disabled={saving || !source.trim()}
                >
                  {sourceIndex === undefined ? "Add protein" : "Save protein"}
                </button>
                {sourceIndex !== undefined && (
                  <button type="button" className="ghost" onClick={resetSource}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

export function Food({
  items,
  today,
  put,
  guard,
  help,
}: {
  items: Item[];
  today: string;
  put: Put;
  guard: SaveGuard;
  help: (message: string) => void;
}) {
  const [view, setView] = useState<"week" | "recipes">("week");
  const [plan, setPlan] = useState<number>();
  const recipes = items.filter(isRecipe);
  async function addGroceries(ingredients: Ingredient[], recipeTitle: string) {
    const orders = items.filter(isOrder);
    const saved = catalog(orders);
    const pending = orders.filter(remaining);
    let added = 0;
    for (const { name, amount } of ingredients) {
      const body = recipeTitle + " · " + amount;
      if (
        pending.some(
          (order) =>
            normalize(order.title) === normalize(name) &&
            order.data.body === body,
        )
      )
        continue;
      const match = saved.find(
        (r) => normalize(r.order.title) === normalize(name),
      );
      const { id: _, ...draft } = newOrder(today, name, "Groceries", match);
      const result = await put(
        { ...draft, data: { ...draft.data, body } },
        true,
      );
      if (isOrder(result)) pending.push(result);
      added++;
    }
    help(
      added
        ? added +
            " ingredient" +
            (added === 1 ? "" : "s") +
            " added to Buying List"
        : "Ingredients are already on the Buying List",
    );
  }
  return (
    <div className="foodPage">
      <SegmentedControl
        label="Food views"
        value={view}
        options={options}
        onChange={(next) => {
          if (next === view) return;
          if (guard.current) guard.current(() => setView(next));
          else setView(next);
        }}
      />
      {view === "week" ? (
        <FoodWeek
          items={items}
          today={today}
          put={put}
          recipes={recipes}
          plannedRecipe={recipes.find((r) => r.id === plan)}
          clearPlan={() => setPlan(undefined)}
          guard={guard}
        />
      ) : (
        <FoodRecipes
          recipes={recipes}
          today={today}
          put={put}
          guard={guard}
          addGroceries={addGroceries}
          plan={(recipe) => {
            setPlan(recipe.id);
            setView("week");
          }}
        />
      )}
    </div>
  );
}

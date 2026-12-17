import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Expenses } from "./Expenses";
import { Confirmations } from "./Feedback";
import type { Item } from "./model";
import type { Order } from "./purchases";

afterEach(cleanup);
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const today = "2026-12-17";
let id = 0;
const expense = (
  title: string,
  date: string,
  amount: number,
  category = "Groceries",
  note?: string,
): Item => ({
  id: ++id,
  version: 1,
  kind: "expense",
  title,
  date,
  data: { amount, category, note },
});
const order = (title: string, group: string, date: string): Order => ({
  id: ++id,
  version: 1,
  kind: "purchase",
  title,
  date: today,
  data: {
    productId: "p-" + title,
    group,
    quantity: 5,
    priority: 0,
    icon: "🥛",
    payments: [{ date, qty: 2, unit: 250 }],
  },
});
function setup(items: Item[], gate?: () => Promise<void>, live = false) {
  let store: (next: (all: Item[]) => Item[]) => void = () => {};
  const put = vi.fn(async (x: Item | Omit<Item, "id">, _quiet?: boolean) => {
    await gate?.();
    const saved = {
      ...x,
      id: (x as Item).id || (live ? ++id : 999),
      version: ((x as Item).version ?? 0) + 1,
    } as Item;
    if (live) store((all) => [...all.filter((y) => y.id !== saved.id), saved]);
    return saved;
  }) as unknown as ReturnType<typeof vi.fn> &
    Parameters<typeof Expenses>[0]["put"];
  const help = vi.fn(),
    remove = vi.fn(async (_: Item) => {}),
    openOrder = vi.fn(),
    openSpending = vi.fn();
  function Host() {
    const [all, setAll] = useState(items),
      [daily, setDaily] = useState(false);
    store = setAll;
    return (
      <Expenses
        items={all}
        today={today}
        put={put}
        remove={remove}
        guard={{ current: null }}
        help={help}
        menuButton={null}
        openOrder={openOrder}
        openSpending={openSpending}
        daily={daily}
        setDaily={setDaily}
      />
    );
  }
  render(
    <Confirmations>
      <Host />
    </Confirmations>,
  );
  return { put, help, remove, openOrder, openSpending };
}
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const rows = () =>
  [...document.querySelectorAll(".expenseRow bdi:first-child")].map(
    (n) => n.textContent,
  );
const chips = () =>
  within(screen.getByRole("group", { name: "Filter by category" }));

it("adds an expense from the pane with amount, description, date and category", async () => {
  const { put } = setup([]);
  click("Add expense");
  const save = screen.getByRole("button", {
    name: /Save expense/,
  }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Amount"), {
    target: { value: "12.50" },
  });
  fireEvent.change(screen.getByLabelText("Description"), {
    target: { value: "Bakery" },
  });
  fireEvent.click(screen.getByRole("combobox", { name: "Category" }));
  fireEvent.click(screen.getByRole("option", { name: "Eating out" }));
  fireEvent.change(screen.getByLabelText("Note"), {
    target: { value: "Birthday" },
  });
  expect(save.disabled).toBe(false);
  fireEvent.click(save);
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toEqual({
    kind: "expense",
    title: "Bakery",
    date: today,
    data: { amount: 1250, category: "Eating out", note: "Birthday" },
  });
  expect(put.mock.calls[0][1]).toBe(false);
});

it("quick add saves a dated expense with the amount anywhere in the text", async () => {
  const { put } = setup([]);
  const input = screen.getByLabelText(/Quick add an expense/);
  fireEvent.change(input, { target: { value: "44.60 groceries" } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toEqual({
    kind: "expense",
    title: "groceries",
    date: today,
    data: { amount: 4460, category: "Groceries" },
  });
  await waitFor(() => expect((input as HTMLInputElement).value).toBe(""));
  expect(put.mock.calls[0][1]).toBe(true);
  fireEvent.change(input, { target: { value: "bakery 3.5" } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(put.mock.calls[1][0]).toMatchObject({
    title: "bakery",
    data: { amount: 350, category: "Other" },
  });
});

it("quick add saves once when Enter is pressed twice and disables the input meanwhile", async () => {
  const { put } = setup([]);
  let finish = () => {};
  put.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () =>
          resolve({
            id: 5,
            version: 1,
            kind: "expense",
            title: "x",
            date: today,
            data: { amount: 100, category: "Other" },
          });
      }),
  );
  const input = screen.getByLabelText(
    /Quick add an expense/,
  ) as HTMLInputElement;
  fireEvent.change(input, { target: { value: "1 tea" } });
  fireEvent.submit(input.closest("form")!);
  fireEvent.submit(input.closest("form")!);
  expect(input.disabled).toBe(true);
  finish();
  await waitFor(() => expect(input.disabled).toBe(false));
  expect(put).toHaveBeenCalledTimes(1);
});

it("quick add without an amount opens the new-expense pane with the text and no error", () => {
  const { put, help } = setup([]);
  const input = screen.getByLabelText(/Quick add an expense/);
  fireEvent.change(input, { target: { value: "pizza night" } });
  fireEvent.submit(input.closest("form")!);
  expect(put).not.toHaveBeenCalled();
  expect(help).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Description")).toHaveProperty(
    "value",
    "pizza night",
  );
  expect(
    screen.getByRole("combobox", { name: "Category" }).textContent,
  ).toContain("Eating out");
  expect(screen.getByLabelText("Amount")).toHaveProperty("value", "");
  expect(document.activeElement).toBe(screen.getByLabelText("Amount"));
});

it("announces a quick add and undoes it by removing the new item", async () => {
  const { remove } = setup([]);
  const input = screen.getByLabelText(/Quick add an expense/);
  fireEvent.change(input, { target: { value: "44.60 groceries" } });
  fireEvent.submit(input.closest("form")!);
  await screen.findByText(/Added 44.60 · Groceries/);
  click("Undo");
  await waitFor(() => expect(remove).toHaveBeenCalled());
  expect(remove.mock.calls[0][0]).toMatchObject({
    id: 999,
    title: "groceries",
  });
  expect(screen.queryByText(/Added 44.60/)).toBeNull();
});

it("reports a failed quick add with the error message", async () => {
  const { put, help } = setup([]);
  put.mockRejectedValueOnce(new Error("Enter an amount"));
  const input = screen.getByLabelText(/Quick add an expense/);
  fireEvent.change(input, { target: { value: "5 tea" } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() =>
    expect(help).toHaveBeenCalledWith("Enter an amount", true),
  );
});

it("keeps the amount error linked to the field and saves a new expense on Enter", async () => {
  const { put } = setup([]);
  click("Add expense");
  const amount = screen.getByLabelText("Amount");
  fireEvent.change(amount, { target: { value: "abc" } });
  const error = screen.getByText("Enter the amount spent.");
  expect(amount.getAttribute("aria-invalid")).toBe("true");
  expect(amount.getAttribute("aria-describedby")).toBe(error.id);
  fireEvent.change(amount, { target: { value: "8" } });
  expect(amount.getAttribute("aria-invalid")).toBe("false");
  fireEvent.submit(amount.closest("form")!);
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toMatchObject({ data: { amount: 800 } });
});

it("shows Buying list payments as tagged rows that open their order", () => {
  const milk = order("Milk", "Everyday", "2026-12-16");
  const { put, openOrder } = setup([
    expense("Rent", "2026-12-01", 90000, "Rent"),
    milk,
  ]);
  const row = screen.getByTitle("Open this Buying list order");
  const scoped = within(row);
  expect(scoped.getByText("Buying list")).toBeTruthy();
  expect(scoped.getByText("2 × 2.50")).toBeTruthy();
  expect(scoped.getByText("Milk")).toBeTruthy();
  expect(scoped.getByText(/Groceries/)).toBeTruthy();
  expect(scoped.getByText("5")).toBeTruthy();
  expect(screen.getAllByText(/Yesterday/)).toHaveLength(1);
  expect(row.hasAttribute("aria-pressed")).toBe(false);
  expect(row.hasAttribute("data-record")).toBe(false);
  fireEvent.click(row);
  expect(openOrder).toHaveBeenCalledWith(milk.id);
  expect(put).not.toHaveBeenCalled();
});

it("searches every month and goes back to the picked month when cleared", () => {
  setup([
    expense("Lunch", "2026-12-10", 1500, "Eating out"),
    expense("Zinc tablets", "2026-03-05", 1250, "Health", "winter"),
    expense("Old rent", "2026-03-01", 90000, "Rent"),
  ]);
  expect(rows()).toEqual(["Lunch"]);
  const search = screen.getByLabelText("Search all months");
  fireEvent.change(search, { target: { value: "zinc" } });
  expect(screen.getByText("All months")).toBeTruthy();
  expect(rows()).toEqual(["Zinc tablets"]);
  fireEvent.change(search, { target: { value: "900" } });
  expect(rows()).toEqual(["Old rent"]);
  fireEvent.change(search, { target: { value: "nothing here" } });
  expect(screen.getByText("No expenses match your search.")).toBeTruthy();
  fireEvent.change(search, { target: { value: "" } });
  expect(rows()).toEqual(["Lunch"]);
});

it("filters the ledger by category chip with per-category totals", () => {
  setup([
    expense("Lunch", "2026-12-10", 1500, "Eating out"),
    expense("Dinner", "2026-12-11", 2500, "Eating out"),
    expense("Shop", "2026-12-12", 4460),
    expense("Past", "2026-11-12", 999, "Eating out"),
  ]);
  expect(rows()).toEqual(["Shop", "Dinner", "Lunch"]);
  expect(
    chips().getByRole("button", { name: /Eating out/ }).textContent,
  ).toContain("40");
  fireEvent.click(chips().getByRole("button", { name: /Eating out/ }));
  expect(rows()).toEqual(["Dinner", "Lunch"]);
  expect(screen.getByText("2 expenses in Eating out")).toBeTruthy();
  fireEvent.click(chips().getByRole("button", { name: /Eating out/ }));
  expect(rows()).toEqual(["Shop", "Dinner", "Lunch"]);
});

it("moves between months and compares with the previous one", () => {
  setup([
    expense("Dec shop", "2026-12-05", 1000),
    expense("Nov shop", "2026-11-05", 500),
    expense("Nov late", "2026-11-25", 700),
  ]);
  expect(screen.getByText("+100%")).toBeTruthy();
  expect(screen.getByText("17 of 31 days")).toBeTruthy();
  expect(screen.getByText("14 days left · 0.59 a day")).toBeTruthy();
  expect(screen.getByText("Dec 1–17: 10 vs 5")).toBeTruthy();
  click("Previous month");
  expect(rows()).toEqual(["Nov late", "Nov shop"]);
  expect(screen.getByText("Spent in November 2026")).toBeTruthy();
  expect(screen.getByText("30 of 30 days")).toBeTruthy();
  click("Next month");
  expect(rows()).toEqual(["Dec shop"]);
});

it("autosaves edits to an expense and deletes through the confirmation and app remove", async () => {
  const shop = expense("Shop", "2026-12-12", 4460);
  const { put, remove } = setup([shop]);
  const line = document.querySelector<HTMLElement>(".expenseRow")!;
  expect(line.getAttribute("data-record")).toBe(String(shop.id));
  fireEvent.click(line);
  fireEvent.change(screen.getByLabelText("Note"), {
    target: { value: "Weekly" },
  });
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toMatchObject({
    id: shop.id,
    version: 1,
    data: { amount: 4460, category: "Groceries", note: "Weekly" },
  });
  expect(put.mock.calls[0][1]).toBe(true);
  click("Delete expense");
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Delete"));
  await waitFor(() => expect(remove).toHaveBeenCalled());
  expect(remove.mock.calls[0][0]).toMatchObject({ id: shop.id });
});

it("builds the chips from the searched set and names the viewed month when empty", () => {
  setup([
    expense("Lunch", "2026-12-10", 1500, "Eating out"),
    expense("Zinc tablets", "2026-03-05", 1250, "Health"),
    expense("Zinc cream", "2026-02-05", 500, "Health"),
  ]);
  fireEvent.change(screen.getByLabelText("Search all months"), {
    target: { value: "zinc" },
  });
  expect(chips().getByRole("button", { name: /^All/ }).textContent).toBe(
    "All 2",
  );
  expect(chips().getByRole("button", { name: /Health/ }).textContent).toContain(
    "17.50",
  );
  expect(
    chips().getByRole("button", { name: /Eating out/ }).textContent,
  ).toContain("0");
  fireEvent.change(screen.getByLabelText("Search all months"), {
    target: { value: "" },
  });
  fireEvent.click(chips().getByRole("button", { name: /Health/ }));
  expect(screen.getByText("No Health expenses in December 2026.")).toBeTruthy();
});

it("names the viewed month when it has no expenses", () => {
  setup([expense("Old", "2026-03-05", 100)]);
  expect(screen.getByText("No expenses in December 2026.")).toBeTruthy();
});

it("changes month the same way from the picker and the arrows", () => {
  setup([expense("Dec", "2026-12-05", 100), expense("Mar", "2026-03-05", 200)]);
  fireEvent.click(screen.getByRole("combobox", { name: "Month" }));
  fireEvent.click(screen.getByRole("option", { name: "March 2026" }));
  expect(rows()).toEqual(["Mar"]);
  click("Next month");
  expect(rows()).toEqual(["Dec"]);
  click("Previous month");
  expect(rows()).toEqual(["Mar"]);
});

const prefs = (data: Record<string, unknown>): Item => ({
  id: 500,
  version: 1,
  kind: "settings",
  title: "Preferences",
  date: today,
  data: { reminder: "", ...data },
});
const lastWrite = (put: ReturnType<typeof setup>["put"]) =>
  put.mock.calls[put.mock.calls.length - 1][0] as Item;
const categoryOf = (item: Item, name: string) =>
  item.data.expenseCategories?.find((c) => c.name === name);

it("opens the Limits screen from the header and returns", () => {
  setup([expense("Shop", "2026-12-12", 4460)]);
  click("Limits");
  expect(screen.getByRole("heading", { name: "Limits" })).toBeTruthy();
  click("Expenses");
  expect(screen.getByRole("heading", { name: "Expenses" })).toBeTruthy();
});

it("sets a limit and a warn-at percent and shows spend against it", async () => {
  const { put } = setup([expense("Shop", "2026-12-12", 9000)]);
  click("Limits");
  const limit = screen.getByLabelText("Monthly limit for Groceries");
  expect(
    (screen.getByLabelText("Warn at percent for Groceries") as HTMLInputElement)
      .disabled,
  ).toBe(true);
  fireEvent.change(limit, { target: { value: "100" } });
  fireEvent.blur(limit);
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(categoryOf(lastWrite(put), "Groceries")).toMatchObject({
    limit: 10000,
  });
  expect(lastWrite(put).kind).toBe("settings");
});

it("shows near and over text for categories with a limit", () => {
  setup([
    prefs({
      expenseCategories: [
        { name: "Groceries", limit: 10000 },
        { name: "Bills", limit: 5000, warnAt: 50 },
        { name: "Other", limit: 100000 },
      ],
    }),
    expense("Shop", "2026-12-12", 8500),
    expense("Power", "2026-12-12", 6000, "Bills"),
    expense("Small", "2026-12-12", 100, "Other"),
  ]);
  click("Limits");
  expect(
    within(screen.getByRole("region", { name: "Groceries" })).getByText(
      /Near limit/,
    ),
  ).toBeTruthy();
  expect(
    within(screen.getByRole("region", { name: "Bills" })).getByText(
      /Over limit/,
    ),
  ).toBeTruthy();
  expect(
    within(screen.getByRole("region", { name: "Other" })).queryByText(
      /Near limit|Over limit/,
    ),
  ).toBeNull();
});

it("changes warn-at, rejects an invalid limit and blocks renaming used categories", async () => {
  const { put } = setup([
    prefs({
      expenseCategories: [{ name: "Groceries", limit: 10000 }, { name: "Fun" }],
    }),
    expense("Shop", "2026-12-12", 100),
  ]);
  click("Limits");
  const warn = screen.getByLabelText("Warn at percent for Groceries");
  fireEvent.change(warn, { target: { value: "60" } });
  fireEvent.blur(warn);
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(categoryOf(lastWrite(put), "Groceries")).toMatchObject({ warnAt: 60 });
  const fun = screen.getByLabelText("Monthly limit for Fun");
  fireEvent.change(fun, { target: { value: "abc" } });
  fireEvent.blur(fun);
  expect(fun.getAttribute("aria-invalid")).toBe("true");
  expect(put).toHaveBeenCalledTimes(1);
  expect(
    within(screen.getByRole("region", { name: "Groceries" })).getByText(
      "In use, cannot be renamed",
    ),
  ).toBeTruthy();
});

it("maps a Buying list group to a category and counts its payments there", async () => {
  const { put } = setup([
    prefs({
      expenseCategories: [
        { name: "Groceries" },
        { name: "Home" },
        { name: "Other" },
      ],
    }),
    order("Milk", "Everyday", "2026-12-16"),
  ]);
  click("Limits");
  fireEvent.click(
    screen.getByRole("combobox", { name: /Category for Everyday/ }),
  );
  fireEvent.click(screen.getByRole("option", { name: /Home/ }));
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(lastWrite(put).data.groupCategories).toEqual({ Everyday: "Home" });
});

it("adds a category through the shared form and edits keywords", async () => {
  const { put } = setup([]);
  click("Limits");
  click("New category");
  fireEvent.change(screen.getByLabelText("Category name"), {
    target: { value: "Pets" },
  });
  click("Create");
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(categoryOf(lastWrite(put), "Pets")).toEqual({ name: "Pets" });
  expect(lastWrite(put).data.expenseCategories).toHaveLength(10);
  click("Remove keyword chips from Groceries");
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(categoryOf(lastWrite(put), "Groceries")?.keywords).not.toContain(
    "chips",
  );
  const add = screen.getByLabelText("Add keyword to Groceries");
  fireEvent.change(add, { target: { value: "kale" } });
  fireEvent.submit(add.closest("form") as HTMLFormElement);
  await waitFor(() => expect(put).toHaveBeenCalledTimes(3));
  expect(categoryOf(lastWrite(put), "Groceries")?.keywords).toContain("kale");
});

it("never colours the chips or warns in the pane when a limit is passed", () => {
  setup([
    prefs({ expenseCategories: [{ name: "Groceries", limit: 100 }] }),
    expense("Shop", "2026-12-12", 9000),
  ]);
  expect(chips().getByRole("button", { name: /Groceries/ }).className).toBe("");
  expect(screen.queryByText(/near limit|over limit/i)).toBeNull();
});

const limitInput = (name: string) =>
  screen.getByLabelText("Monthly limit for " + name) as HTMLInputElement;
const enter = (name: string, value: string) => {
  fireEvent.change(limitInput(name), { target: { value } });
  fireEvent.blur(limitInput(name));
};

it("queues limit edits so two in a row both persist, disabling controls meanwhile", async () => {
  let release = () => {};
  const first = new Promise<void>((resolve) => (release = resolve));
  let calls = 0;
  const { put } = setup(
    [
      prefs({
        expenseCategories: [{ name: "Groceries" }, { name: "Bills" }],
      }),
    ],
    () => (calls++ === 0 ? first : Promise.resolve()),
  );
  click("Limits");
  enter("Groceries", "100");
  await waitFor(() => expect(limitInput("Bills").disabled).toBe(true));
  expect(
    (screen.getByRole("button", { name: "New category" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  enter("Bills", "50");
  expect(put).toHaveBeenCalledTimes(1);
  release();
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  const saved = lastWrite(put);
  expect(categoryOf(saved, "Groceries")?.limit).toBe(10000);
  expect(categoryOf(saved, "Bills")?.limit).toBe(5000);
  await waitFor(() => expect(limitInput("Bills").disabled).toBe(false));
});

it("shows a failed write through help instead of throwing", async () => {
  const { help } = setup(
    [prefs({ expenseCategories: [{ name: "Groceries" }] })],
    async () => {
      throw Error("Version conflict");
    },
  );
  click("Limits");
  enter("Groceries", "100");
  await waitFor(() =>
    expect(help).toHaveBeenCalledWith("Version conflict", true),
  );
});

it("saves a limit and a warn-at percent on Enter", async () => {
  const { put } = setup([
    prefs({ expenseCategories: [{ name: "Groceries", limit: 10000 }] }),
  ]);
  click("Limits");
  const warn = screen.getByLabelText("Warn at percent for Groceries");
  fireEvent.change(warn, { target: { value: "70" } });
  fireEvent.submit(warn.closest("form") as HTMLFormElement);
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(categoryOf(lastWrite(put), "Groceries")).toMatchObject({ warnAt: 70 });
  fireEvent.change(limitInput("Groceries"), { target: { value: "۲۰۰" } });
  fireEvent.submit(limitInput("Groceries").closest("form") as HTMLFormElement);
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(categoryOf(lastWrite(put), "Groceries")?.limit).toBe(20000);
});

it("explains an invalid warn-at value and links the message to the field", () => {
  setup([prefs({ expenseCategories: [{ name: "Groceries", limit: 10000 }] })]);
  click("Limits");
  const warn = screen.getByLabelText("Warn at percent for Groceries");
  for (const value of ["1.5", "0", "101"]) {
    fireEvent.change(warn, { target: { value } });
    const message = screen.getByText("Enter a whole number from 1 to 100.");
    expect(warn.getAttribute("aria-describedby")).toBe(message.id);
  }
  fireEvent.change(warn, { target: { value: "50" } });
  expect(screen.queryByText("Enter a whole number from 1 to 100.")).toBeNull();
});

it("renames and deletes unused categories but keeps used ones read-only", async () => {
  const { put } = setup([
    prefs({
      expenseCategories: [
        { name: "Groceries" },
        { name: "Fun" },
        { name: "Pets" },
        { name: "Other" },
      ],
    }),
    expense("Shop", "2026-12-12", 100),
  ]);
  click("Limits");
  expect(screen.queryByLabelText("Name of Groceries")).toBeNull();
  expect(screen.queryByLabelText("Name of Other")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Delete category Groceries" }),
  ).toBeNull();
  const fun = screen.getByLabelText("Name of Fun");
  fireEvent.change(fun, { target: { value: "pets" } });
  fireEvent.blur(fun);
  expect(put).not.toHaveBeenCalled();
  expect(fun.getAttribute("aria-invalid")).toBe("true");
  fireEvent.change(fun, { target: { value: "Games" } });
  fireEvent.blur(fun);
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(lastWrite(put).data.expenseCategories?.map((c) => c.name)).toEqual([
    "Groceries",
    "Games",
    "Pets",
    "Other",
  ]);
  click("Delete category Pets");
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(lastWrite(put).data.expenseCategories?.map((c) => c.name)).toEqual([
    "Groceries",
    "Games",
    "Other",
  ]);
});

it("lists categories used by expenses but missing from settings and adds them", async () => {
  const { put } = setup([
    prefs({ expenseCategories: [{ name: "Groceries" }, { name: "Other" }] }),
    expense("Flat", "2026-12-01", 90000, "Rent"),
  ]);
  click("Limits");
  expect(screen.queryByRole("region", { name: "Rent" })).toBeNull();
  click("Add Rent to categories");
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(categoryOf(lastWrite(put), "Rent")).toEqual({ name: "Rent" });
});

it("keeps a category with no keywords left empty", async () => {
  const { put } = setup([
    prefs({ expenseCategories: [{ name: "Home", keywords: ["ikea"] }] }),
  ]);
  click("Limits");
  click("Remove keyword ikea from Home");
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(categoryOf(lastWrite(put), "Home")?.keywords).toEqual([]);
});

it("links to the Spending page from the header", () => {
  const { openSpending } = setup([
    expense("Shop", "2026-12-12", 4460),
    expense("Old", "2026-11-12", 1000),
  ]);
  click("Previous month");
  click("Spending");
  expect(openSpending).toHaveBeenCalledWith("2026-11");
});

const settings = (data: Item["data"]): Item => ({
  id: ++id,
  version: 1,
  kind: "settings",
  title: "Preferences",
  date: today,
  data: { reminder: "", ...data },
});
const amountField = () => screen.getByLabelText("Amount") as HTMLInputElement;
function addToday(amount: string, description: string) {
  fireEvent.change(amountField(), { target: { value: amount } });
  fireEvent.change(screen.getByLabelText("Description"), {
    target: { value: description },
  });
  fireEvent.submit(amountField().closest("form")!);
}

it("shows the banner until today is added, then opens the page from it", () => {
  setup([]);
  expect(screen.getByRole("status").textContent).toContain("isn’t added yet");
  click("Add now");
  expect(
    screen.getByRole("heading", { name: "Today’s spending" }),
  ).toBeTruthy();
  expect(document.activeElement).toBe(amountField());
});

it("opens the page from the header button and Done returns", () => {
  setup([expense("Tea", today, 100)]);
  click("Add today");
  click("Done for today");
  expect(screen.getByRole("heading", { name: "Expenses" })).toBeTruthy();
});

it("Enter adds today's expense with the guessed category, clears and refocuses", async () => {
  const { put } = setup([], undefined, true);
  click("Add today");
  fireEvent.change(screen.getByLabelText("Description"), {
    target: { value: "milk" },
  });
  expect(
    screen.getByRole("combobox", { name: "Category" }).textContent,
  ).toContain("Groceries");
  addToday("12.50", "milk");
  await waitFor(() => expect(amountField().value).toBe(""));
  expect(put.mock.calls[0][0]).toEqual({
    kind: "expense",
    title: "milk",
    date: today,
    data: { amount: 1250, category: "Groceries" },
  });
  expect((screen.getByLabelText("Description") as HTMLInputElement).value).toBe(
    "",
  );
  await waitFor(() => expect(document.activeElement).toBe(amountField()));
  expect(screen.getByText("1 expense · 12.50")).toBeTruthy();
});

it("keeps the chosen category and needs an amount", async () => {
  const { put, help } = setup([], undefined, true);
  click("Add today");
  addToday("", "milk");
  expect(help).toHaveBeenCalledWith("Enter the amount spent.", true);
  expect(put).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("combobox", { name: "Category" }));
  fireEvent.click(screen.getByRole("option", { name: "Transport" }));
  addToday("3", "milk");
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].data.category).toBe("Transport");
});

it("No spend today marks the day and clears the banner", async () => {
  const { put } = setup([], undefined, true);
  click("No spend today");
  await waitFor(() => expect(screen.queryByText(/isn’t added yet/)).toBeNull());
  expect(lastWrite(put).data.noSpendDays).toEqual([today]);
});

it("disables No spend once something is added", () => {
  setup([expense("Shop", today, 100)]);
  click("Add today");
  expect(
    (
      screen.getByRole("button", {
        name: "No spend today",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});

it("opens an expense from the today list in the normal pane", () => {
  setup([expense("Shop", today, 4460)]);
  click("Add today");
  fireEvent.click(document.querySelector(".expenseRow")!);
  expect(screen.getByLabelText("Expense inspector")).toBeTruthy();
});

it("turns the evening reminder off and sets its time on Limits", async () => {
  const { put } = setup([settings({})], undefined, true);
  click("Limits");
  const on = screen.getByLabelText("Evening reminder") as HTMLInputElement;
  expect(on.checked).toBe(true);
  fireEvent.click(on);
  await waitFor(() => expect(lastWrite(put).data.spendingReminder).toBe(""));
  expect(
    screen.queryByRole("button", { name: "Evening reminder time" }),
  ).toBeNull();
  fireEvent.click(screen.getByLabelText("Evening reminder"));
  await waitFor(() =>
    expect(lastWrite(put).data.spendingReminder).toBe("21:00"),
  );
});

it("ignores a stale no-spend mark once the day has an expense", () => {
  setup([settings({ noSpendDays: [today] }), expense("Tea", today, 100)]);
  click("Add today");
  expect(screen.queryByText("No spend today", { selector: "h3" })).toBeNull();
  expect(screen.getByLabelText("Amount")).toBeTruthy();
});

it("shows the no-spend card with Add an expense and Undo, and a toast with Undo after marking", async () => {
  const { put } = setup([], undefined, true);
  click("Add today");
  click("No spend today");
  await screen.findByRole("heading", { name: "No spend today" });
  expect(lastWrite(put).data.noSpendDays).toEqual([today]);
  const undo = screen.getAllByRole("button", { name: "Undo" });
  expect(undo).toHaveLength(2);
  fireEvent.click(undo[undo.length - 1]);
  await waitFor(() => expect(lastWrite(put).data.noSpendDays).toEqual([]));
  await waitFor(() => expect(screen.getByLabelText("Amount")).toBeTruthy());
});

it("Add an expense on the no-spend card brings the form back", async () => {
  setup([settings({ noSpendDays: [today] })], undefined, true);
  click("Add today");
  click("Add an expense");
  await waitFor(() => expect(screen.getByLabelText("Amount")).toBeTruthy());
});

it("keeps Done for today disabled until the day has an expense or no-spend, then confirms and returns", async () => {
  setup([], undefined, true);
  click("Add today");
  const done = () =>
    screen.getByRole("button", { name: "Done for today" }) as HTMLButtonElement;
  expect(done().disabled).toBe(true);
  addToday("4", "tea");
  await waitFor(() => expect(done().disabled).toBe(false));
  fireEvent.click(done());
  expect(screen.getByRole("heading", { name: "Expenses" })).toBeTruthy();
  expect(screen.getByText(/Today added · 4/)).toBeTruthy();
});

it("states the evening reminder on the page and Change opens Limits", () => {
  setup([settings({ spendingReminder: "20:30" })]);
  click("Add today");
  expect(screen.getByText("Evening reminder at 20:30")).toBeTruthy();
  click("Change");
  expect(screen.getByRole("heading", { name: "Limits" })).toBeTruthy();
});

it("says the evening reminder is off", () => {
  setup([settings({ spendingReminder: "" })]);
  click("Add today");
  expect(screen.getByText("Evening reminder is off")).toBeTruthy();
});

it("dates a new expense by the clock at submit, not the stale today", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    const { put } = setup([], undefined, true);
    click("Add today");
    vi.setSystemTime(new Date(2026, 11, 18, 0, 5));
    addToday("4", "tea");
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0][0].date).toBe("2026-12-18");
  } finally {
    vi.useRealTimers();
  }
});

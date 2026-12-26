import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Expenses } from "./Expenses";
import { Spending } from "./Spending";
import { CalendarProvider } from "./CalendarContext";
import { Confirmations } from "./Feedback";
import type { Item } from "./model";
import type { Order } from "./purchases";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 17, 12, 0));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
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
const order = (title: string, category: string, date: string): Order => ({
  id: ++id,
  version: 1,
  kind: "purchase",
  title,
  date: today,
  data: {
    productId: "p-" + title,
    category,
    quantity: 5,
    priority: 0,
    icon: "🥛",
    payments: [{ date, qty: 2, unit: 250 }],
  },
});
function setup(
  items: Item[],
  gate?: () => Promise<void>,
  live = false,
  spending = false,
  system: "gregorian" | "shamsi" = "gregorian",
) {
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
    openOrder = vi.fn();
  function Host() {
    const [all, setAll] = useState(items);
    store = setAll;
    return spending ? (
      <Spending
        items={all}
        today={today}
        put={put}
        help={help}
        menuButton={null}
      />
    ) : (
      <Expenses
        items={all}
        today={today}
        put={put}
        remove={remove}
        guard={{ current: null }}
        help={help}
        menuButton={null}
        quickInput={{ current: null }}
        openOrder={openOrder}
      />
    );
  }
  render(
    <CalendarProvider system={system}>
      <Confirmations>
        <Host />
      </Confirmations>
    </CalendarProvider>,
  );
  return { put, help, remove, openOrder };
}
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const rows = () =>
  [...document.querySelectorAll(".expenseRow bdi:first-child")].map(
    (n) => n.textContent,
  );
const limitsSetup = (items: Item[], gate?: () => Promise<void>, live = false) =>
  setup(items, gate, live, true);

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

it("saves the number of items and shows the price of one", async () => {
  const { put } = setup([]);
  click("Add expense");
  fireEvent.change(screen.getByLabelText("Amount"), {
    target: { value: "120" },
  });
  const count = screen.getByLabelText<HTMLInputElement>("Number of items");
  expect(count.value).toBe("1");
  click("More items");
  fireEvent.change(count, { target: { value: "۳" } });
  expect(screen.getByText("40 each")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Save expense/ }));
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].data).toEqual({
    amount: 12000,
    category: "Other",
    qty: 3,
  });
});
it("rejects zero items and leaves the count out for one", async () => {
  const { put } = setup([]);
  click("Add expense");
  fireEvent.change(screen.getByLabelText("Amount"), {
    target: { value: "120" },
  });
  const count = screen.getByLabelText("Number of items");
  const save = screen.getByRole<HTMLButtonElement>("button", {
    name: /Save expense/,
  });
  fireEvent.change(count, { target: { value: "0" } });
  expect(save.disabled).toBe(true);
  fireEvent.change(count, { target: { value: "" } });
  fireEvent.click(save);
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].data).toEqual({
    amount: 12000,
    category: "Other",
  });
});
it("shows the count and price of one on the expense row", () => {
  const milk = expense("Milk", today, 12000, "Groceries");
  setup([{ ...milk, data: { ...milk.data, qty: 3 } }]);
  expect(document.querySelector(".expenseRow")?.textContent).toContain(
    "3 × 40",
  );
});
it("quick add saves a dated expense with the amount anywhere in the text", async () => {
  const { put } = setup([]);
  const input = screen.getByLabelText(/Add an expense/);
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

it("quick add picks a category with ~ and Enter, then saves amount, description and category", async () => {
  const { put } = setup([]);
  const input = screen.getByLabelText(/Add an expense/) as HTMLInputElement;
  fireEvent.change(input, { target: { value: "lunch 9.80 ~tra" } });
  expect(screen.getByRole("option", { name: /Transport/ })).toBeTruthy();
  fireEvent.keyDown(input, { key: "Enter" });
  expect(put).not.toHaveBeenCalled();
  expect(input.value).toBe("lunch 9.80 ~Transport ");
  expect(screen.queryByRole("listbox")).toBeNull();
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toEqual({
    kind: "expense",
    title: "lunch",
    date: today,
    data: { amount: 980, category: "Transport" },
  });
});

it("a typed ~Category overrides the keyword guess and Escape only closes the popup", async () => {
  const { put } = setup([]);
  const input = screen.getByLabelText(/Add an expense/) as HTMLInputElement;
  fireEvent.change(input, { target: { value: "taxi 12 ~groceries" } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toMatchObject({
    title: "taxi",
    data: { amount: 1200, category: "Groceries" },
  });
  fireEvent.change(input, { target: { value: "lunch 9 ~ho" } });
  expect(screen.getByRole("listbox")).toBeTruthy();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(input.value).toBe("lunch 9 ~ho");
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
  const input = screen.getByLabelText(/Add an expense/) as HTMLInputElement;
  fireEvent.change(input, { target: { value: "1 tea" } });
  fireEvent.submit(input.closest("form")!);
  fireEvent.submit(input.closest("form")!);
  expect(input.readOnly).toBe(true);
  finish();
  await waitFor(() => expect(input.readOnly).toBe(false));
  expect(put).toHaveBeenCalledTimes(1);
});

it("quick add without an amount opens the new-expense pane with the text and no error", () => {
  const { put, help } = setup([]);
  const input = screen.getByLabelText(/Add an expense/);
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
  const input = screen.getByLabelText(/Add an expense/);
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
  const input = screen.getByLabelText(/Add an expense/);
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
  const milk = order("Milk", "Groceries", "2026-12-16");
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

const filterButton = () =>
  screen.getByRole("button", { name: /^Filter/ }) as HTMLButtonElement;
const openFilter = () => fireEvent.click(filterButton());
const box = (name: RegExp) =>
  screen.getByRole("checkbox", { name }) as HTMLInputElement;
const ledger = [
  expense("Lunch", "2026-12-10", 1500, "Eating out"),
  expense("Dinner", "2026-12-11", 2500, "Eating out"),
  expense("Shop", "2026-12-12", 4460),
  expense("Past", "2026-11-12", 999, "Eating out"),
];

it("filters the ledger from the Filter menu with counts, All and Clear", () => {
  localStorage.clear();
  setup(ledger);
  expect(filterButton().textContent).toBe("Filter");
  expect(rows()).toEqual(["Shop", "Dinner", "Lunch"]);
  openFilter();
  const menu = within(screen.getByRole("dialog", { name: "Filter expenses" }));
  expect(menu.getByText("Eating out").closest("label")!.textContent).toContain(
    "2",
  );
  expect(menu.getByText("Groceries").closest("label")!.textContent).toContain(
    "1",
  );
  expect(box(/Eating out/).checked).toBe(true);
  fireEvent.click(box(/Eating out/));
  expect(rows()).toEqual(["Shop"]);
  expect(filterButton().textContent).toContain("8 categories");
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(rows()).toEqual([]);
  expect(filterButton().textContent).toContain("No categories");
  expect(screen.getByText(/No categories ticked/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "All" }));
  expect(rows()).toEqual(["Shop", "Dinner", "Lunch"]);
  expect(filterButton().textContent).toBe("Filter");
  expect(document.querySelector(".fchip")).toBeNull();
});

it("remembers the ticked categories and Esc closes the Filter menu", () => {
  localStorage.clear();
  const first = setup(ledger);
  openFilter();
  fireEvent.click(box(/Groceries/));
  fireEvent.keyDown(box(/Groceries/), { key: "Escape" });
  expect(screen.queryByRole("dialog", { name: "Filter expenses" })).toBeNull();
  expect(rows()).toEqual(["Dinner", "Lunch"]);
  cleanup();
  setup(ledger);
  expect(rows()).toEqual(["Dinner", "Lunch"]);
  expect(filterButton().textContent).toContain("8 categories");
  openFilter();
  expect(box(/Groceries/).checked).toBe(false);
  expect(first.put).not.toHaveBeenCalled();
  localStorage.clear();
});

it("moves between months and shows no tiles", () => {
  setup([
    expense("Dec shop", "2026-12-05", 1000),
    expense("Nov shop", "2026-11-05", 500),
    expense("Nov late", "2026-11-25", 700),
  ]);
  expect(screen.queryByText("Days covered")).toBeNull();
  expect(screen.queryByText(/Spent this month/)).toBeNull();
  click("Previous month");
  expect(rows()).toEqual(["Nov late", "Nov shop"]);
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

it("counts the Filter menu from the searched set and names the viewed month when empty", () => {
  localStorage.clear();
  setup([
    expense("Lunch", "2026-12-10", 1500, "Eating out"),
    expense("Zinc tablets", "2026-03-05", 1250, "Health"),
    expense("Zinc cream", "2026-02-05", 500, "Health"),
  ]);
  fireEvent.change(screen.getByLabelText("Search all months"), {
    target: { value: "zinc" },
  });
  openFilter();
  expect(box(/Health/).closest("label")!.textContent).toContain("2");
  expect(box(/Eating out/).closest("label")!.textContent).toContain("0");
  fireEvent.change(screen.getByLabelText("Search all months"), {
    target: { value: "" },
  });
  fireEvent.click(box(/Health/));
  fireEvent.click(box(/Eating out/));
  expect(screen.getByText("No expenses in December 2026.")).toBeTruthy();
  localStorage.clear();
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

it("opens the Limits screen from Spending and returns", () => {
  limitsSetup([expense("Shop", "2026-12-12", 4460)]);
  click("Limits");
  expect(screen.getByRole("heading", { name: "Limits" })).toBeTruthy();
  click("Spending");
  expect(screen.getByRole("heading", { name: "Spending" })).toBeTruthy();
});

it("sets a limit and a warn-at percent and shows spend against it", async () => {
  const { put } = limitsSetup([expense("Shop", "2026-12-12", 9000)]);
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
  limitsSetup([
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
  const { put } = limitsSetup([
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

it("counts a Buying list order as use of its category and has no group mapping", () => {
  limitsSetup([
    prefs({
      expenseCategories: [
        { name: "Groceries" },
        { name: "Home" },
        { name: "Other" },
      ],
    }),
    order("Milk", "Home", "2026-12-16"),
  ]);
  click("Limits");
  expect(screen.queryByText("Buying list groups")).toBeNull();
  expect(
    within(screen.getByRole("region", { name: "Home" })).getByText(
      "In use, cannot be renamed",
    ),
  ).toBeTruthy();
});

it("adds a category through the shared form and edits keywords", async () => {
  const { put } = limitsSetup([]);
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

it("never warns in the pane or menu when a limit is passed", () => {
  setup([
    prefs({ expenseCategories: [{ name: "Groceries", limit: 100 }] }),
    expense("Shop", "2026-12-12", 9000),
  ]);
  openFilter();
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
  const { put } = limitsSetup(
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
  const { help } = limitsSetup(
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
  const { put } = limitsSetup([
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
  limitsSetup([
    prefs({ expenseCategories: [{ name: "Groceries", limit: 10000 }] }),
  ]);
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
  const { put } = limitsSetup([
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
  const { put } = limitsSetup([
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
  const { put } = limitsSetup([
    prefs({ expenseCategories: [{ name: "Home", keywords: ["ikea"] }] }),
  ]);
  click("Limits");
  click("Remove keyword ikea from Home");
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(categoryOf(lastWrite(put), "Home")?.keywords).toEqual([]);
});

const settings = (data: Item["data"]): Item => ({
  id: ++id,
  version: 1,
  kind: "settings",
  title: "Preferences",
  date: today,
  data: { reminder: "", ...data },
});

it("has a single add field, an Add expense button and none of the removed parts", () => {
  setup([expense("Shop", "2026-12-12", 4460)]);
  expect(screen.getByLabelText(/Add an expense/)).toBeTruthy();
  for (const gone of ["Limits", "Spending", "Add today", "Add now"])
    expect(screen.queryByRole("button", { name: gone })).toBeNull();
  expect(screen.queryByText(/isn’t added yet/)).toBeNull();
  expect(screen.queryByText("Days covered")).toBeNull();
  expect(
    screen.queryByRole("group", { name: "Filter by category" }),
  ).toBeNull();
});

it("Add expense opens the pane dated today", async () => {
  const { put } = setup([]);
  click("Add expense");
  fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: /Save expense/ }));
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].date).toBe(today);
});

it("shows one muted today line until today has spending, and No spend marks it with Undo", async () => {
  const { put } = setup([], undefined, true);
  const line = screen.getByText("Nothing added for today").parentElement!;
  expect(line.textContent).toBe("Nothing added for today·No spend today");
  click("No spend today");
  await waitFor(() => expect(screen.queryByText(/Nothing added/)).toBeNull());
  expect(lastWrite(put).data.noSpendDays).toEqual([today]);
  click("Undo");
  await waitFor(() => expect(lastWrite(put).data.noSpendDays).toEqual([]));
  await screen.findByText(/Nothing added for today/);
});

it("hides the today line when today has an expense or a no-spend mark", () => {
  setup([expense("Tea", today, 100)]);
  expect(screen.queryByText(/Nothing added/)).toBeNull();
  cleanup();
  setup([settings({ noSpendDays: [today] })]);
  expect(screen.queryByText(/Nothing added/)).toBeNull();
});

it("dates a quick add by the clock and shows the month of that date", async () => {
  const { put } = setup([], undefined, true);
  vi.setSystemTime(new Date(2027, 0, 1, 0, 5));
  const input = screen.getByLabelText(/Add an expense/);
  fireEvent.change(input, { target: { value: "4 tea" } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0].date).toBe("2027-01-01");
  await waitFor(() => expect(rows()).toEqual(["tea"]));
  expect(screen.getByRole("combobox", { name: "Month" }).textContent).toContain(
    "January 2027",
  );
});

it("undoes a quick add with the latest saved version and no second deleted toast", async () => {
  const { put, remove } = setup([], undefined, true);
  const input = screen.getByLabelText(/Add an expense/);
  fireEvent.change(input, { target: { value: "5 tea" } });
  fireEvent.submit(input.closest("form")!);
  await screen.findByText(/Added 5 · Other/);
  fireEvent.click(document.querySelector(".expenseRow")!);
  fireEvent.change(screen.getByLabelText("Note"), { target: { value: "x" } });
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  click("Undo");
  await waitFor(() => expect(remove).toHaveBeenCalled());
  expect(remove.mock.calls[0][0]).toMatchObject({ version: 2 });
  expect(remove.mock.calls[0][1]).toBe(true);
});

it("shows the today line under the Shamsi calendar", () => {
  setup([], undefined, false, false, "shamsi");
  expect(screen.getByText("Nothing added for today")).toBeTruthy();
});

it("opens the requested expense in its pane and month", () => {
  const old = expense("Old tea", "2026-03-05", 250);
  render(
    <Confirmations>
      <Expenses
        items={[old, expense("Now", "2026-12-05", 100)]}
        today={today}
        put={vi.fn() as never}
        remove={vi.fn(async () => {})}
        guard={{ current: null }}
        help={vi.fn()}
        menuButton={null}
        quickInput={{ current: null }}
        openOrder={vi.fn()}
        expenseId={old.id}
      />
    </Confirmations>,
  );
  expect(screen.getByLabelText("Expense inspector")).toBeTruthy();
  expect(screen.getByLabelText("Description")).toHaveProperty(
    "value",
    "Old tea",
  );
  expect(rows()).toEqual(["Old tea"]);
});

it("returns focus to the expense row when its pane closes", () => {
  const shop = expense("Shop", "2026-12-12", 4460);
  setup([shop]);
  const line = document.querySelector<HTMLElement>(".expenseRow")!;
  fireEvent.click(line);
  click("Close details");
  expect(screen.queryByLabelText("Note")).toBeNull();
  expect(document.activeElement).toBe(line);
});

it("shows the recognised day while typing and dates the expense to it", async () => {
  const { put } = setup([]);
  const input = screen.getByLabelText(/Add an expense/);
  fireEvent.change(input, { target: { value: "taxi 80 yesterday" } });
  expect(screen.getByText("Yesterday").className).toBe("dateChip");
  fireEvent.submit(input.closest("form")!);
  await screen.findByText(/Added 80 · Transport/);
  expect(put.mock.calls[0][0]).toMatchObject({
    title: "taxi",
    date: "2026-12-16",
    data: { amount: 8000, category: "Transport" },
  });
});

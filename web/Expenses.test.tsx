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
function setup(items: Item[]) {
  const put = vi.fn(async (x: Item | Omit<Item, "id">, _quiet?: boolean) => ({
    ...x,
    id: (x as Item).id || 999,
    version: ((x as Item).version ?? 0) + 1,
  })) as unknown as ReturnType<typeof vi.fn> &
    Parameters<typeof Expenses>[0]["put"];
  const help = vi.fn(),
    remove = vi.fn(async (_: Item) => {}),
    openOrder = vi.fn();
  render(
    <Confirmations>
      <Expenses
        items={items}
        today={today}
        put={put}
        remove={remove}
        guard={{ current: null }}
        help={help}
        menuButton={null}
        openOrder={openOrder}
      />
    </Confirmations>,
  );
  return { put, help, remove, openOrder };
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

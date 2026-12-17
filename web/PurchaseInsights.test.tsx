import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  within,
} from "@testing-library/react";
import { PurchaseInsights } from "./PurchaseInsights";
import type { Order, Payment } from "./purchases";

afterEach(cleanup);
const today = "2026-12-17";
const payment = (date = today, qty = 1, unit = 150): Payment => ({
  date,
  qty,
  unit,
});
const milk = (id: number, payments: Payment[], productId = "milk"): Order => ({
  id,
  title: "Milk",
  kind: "purchase",
  date: today,
  data: {
    productId,
    quantity: 10,
    priority: 0,
    category: "Groceries",
    estimate: 100,
    payments,
  },
});
const open = vi.fn();
const view = (orders: Order[], initialProduct?: string) => (
  <PurchaseInsights
    orders={orders}
    today={today}
    initialProduct={initialProduct}
    back={() => {}}
    open={open}
  />
);
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const metric = (label: string) =>
  screen.getByText(label).nextElementSibling?.textContent;

it("opens Weekly first and filters actual payments by day, week and category while retaining outstanding quantities", () => {
  const first = milk(1, [
    payment("2026-12-10", 2),
    payment(today, 2, 99),
    payment("2026-12-11", 1, 1),
  ]);
  const second = milk(2, [payment(today, 1, 9000)], "bread");
  second.title = "Bread";
  second.data.category = "Bakery";
  second.data.estimate = undefined;
  render(view([first, second]));
  const tabs = screen.getByRole("group", { name: "Purchase insights" });
  expect(
    within(tabs)
      .getAllByRole("button")
      .map((b) => b.textContent),
  ).toEqual(["Weekly", "By item", "All purchases"]);
  expect(within(tabs).getByText("Weekly").getAttribute("aria-pressed")).toBe(
    "true",
  );
  expect(screen.getByText("91.99")).toBeTruthy();
  expect(screen.getByText("1 unpriced item excluded")).toBeTruthy();
  fireEvent.click(
    within(
      screen.getByRole("group", { name: "Filter purchases by category" }),
    ).getByText("Groceries"),
  );
  expect(metric("Still to buy · Estimate")).toBe("5");
  expect(screen.getByText("2 purchases · Groceries")).toBeTruthy();
  click(/Show purchases for Dec 17/);
  expect(screen.getByText("Purchases · Dec 17")).toBeTruthy();
  click(/Milk/);
  expect(open).toHaveBeenCalledWith(first, 1);
  click("Previous week");
  expect(screen.getByText("1 purchase · Groceries")).toBeTruthy();
  expect(screen.getByText("Recent purchases")).toBeTruthy();
});

it("isolates lookalike products, links repeat orders by ID and graphs six purchases, including multiple buys on the same day", () => {
  const old = milk(1, [
    payment("2026-11-30"),
    payment("2026-12-01"),
    payment("2026-12-04"),
    payment("2026-12-11"),
    payment(today, 2),
  ]);
  const other = milk(2, [payment(today, 8, 9000)], "other");
  const { rerender } = render(view([other, old], "milk"));
  expect(
    screen.getByText("1 more purchase to see the unit price chart."),
  ).toBeTruthy();
  const next = milk(3, [payment(today, 2, 250)]);
  next.data.category = "Groceries";
  rerender(view([next, other, old], "milk"));
  expect(metric("Total spent")).toBe("14");
  expect(metric("Avg. unit price")).toBe("1.75");
  expect(metric("Latest price")).toBe("2.50");
  const chart = screen.getByRole("group", {
    name: "Unit price by purchase date",
  });
  expect(within(chart).getAllByRole("button")).toHaveLength(5);
  expect(
    within(chart).getByRole("button", { name: /2 × 1.50 = 3, 2 × 2.50 = 5/ }),
  ).toBeTruthy();
  expect(screen.getAllByTitle("View or edit this purchase")).toHaveLength(6);
  click("Newest first");
  fireEvent.click(screen.getAllByTitle("View or edit this purchase")[0]);
  expect(open).toHaveBeenLastCalledWith(old, 0);
});

it("finds past purchases by item, date and price, counts quantities and opens the correct entry", () => {
  const order = milk(3, [payment(today), payment("2025-10-09", 2, 9810)]);
  render(view([order]));
  click("All purchases");
  const search = screen.getByLabelText("Search item, date or price");
  fireEvent.change(search, { target: { value: "milk 2025-10 98.1" } });
  expect(metric("Total spent")).toBe("196.20");
  expect(metric("Purchases")).toBe("1");
  expect(metric("Units bought")).toBe("2");
  fireEvent.click(screen.getByTitle("View or edit this purchase"));
  expect(open).toHaveBeenLastCalledWith(order, 1);
  fireEvent.change(search, { target: { value: "nothing" } });
  expect(screen.getByText("No purchases match your search.")).toBeTruthy();
});

it("handles free same-day purchases and keeps long histories accessible", () => {
  const order = milk(
    1,
    Array.from({ length: 51 }, () => payment(today, 1, 0)),
  );
  order.data.quantity = 51;
  render(view([order], "milk"));
  const chart = screen.getByRole("group", {
    name: "Unit price by purchase date",
  });
  expect(chart.innerHTML).not.toMatch(/Infinity|NaN/);
  expect(within(chart).getAllByRole("button")).toHaveLength(1);
  click("Show more purchases");
  expect(screen.getAllByTitle("View or edit this purchase")).toHaveLength(51);
});

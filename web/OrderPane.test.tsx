import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { OrderPane } from "./OrderPane";
import { Confirmations } from "./Feedback";
import { type Order } from "./purchases";
import { ConflictError } from "./api";
import { defaultCategories } from "./expenseData";

const order: Order = {
  id: 1,
  version: 3,
  kind: "purchase",
  title: "Tuna",
  date: "2026-12-15",
  data: {
    productId: "d221797e-2221-467d-9a89-bfdb1ed0ac73",
    priority: 1,
    category: "Groceries",
    quantity: 6,
    estimate: 15045,
    body: "https://example.org/detail",
    payments: [{ date: "2026-12-15", qty: 1, unit: 13000 }],
  },
};
function setup(
  current = order,
  index?: number,
  withCategory = true,
  seeSpending?: () => void,
) {
  const addCategory = vi.fn(async (_: string) => true);
  const save = vi.fn(async (o: Order) => ({
    ...o,
    version: (o.version ?? 0) + 1,
  }));
  const close = vi.fn(),
    remove = vi.fn(async () => {});
  render(
    <Confirmations>
      <OrderPane
        order={current}
        today="2026-12-17"
        categories={defaultCategories}
        close={close}
        remove={remove}
        save={save}
        addCategory={withCategory ? addCategory : undefined}
        paymentIndex={index}
        seeSpending={seeSpending}
      />
    </Confirmations>,
  );
  return { save, close, remove, addCategory };
}
function change(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}
it("starts fresh orders explicitly, preserving product identity and price precision", async () => {
  const { save } = setup({
    ...order,
    id: 0,
    data: { ...order.data, payments: [] },
  });
  change("Target quantity", "4");
  change("Est. unit price", "2.25k");
  expect(save).not.toHaveBeenCalled();
  click("Add purchase");
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        quantity: 4,
        estimate: 225000,
        payments: [],
        productId: order.data.productId,
      }),
    }),
  );
  await waitFor(() =>
    expect(screen.getByText("Add purchase").closest("fieldset")?.disabled).toBe(
      false,
    ),
  );
});
it("records only units still needed, keeps the estimate and flushes navigation edits with the latest version", async () => {
  const { save, close } = setup(order, -1);
  change("Quantity purchased", "6");
  expect(
    (screen.getByText("Record purchase") as HTMLButtonElement).disabled,
  ).toBe(true);
  change("Quantity purchased", "2");
  change("Paid per unit", "99.95");
  click("Record purchase");
  await screen.findByText("Saved");
  expect(save.mock.calls[0][0].data).toMatchObject({
    estimate: 15045,
    payments: [
      ...order.data.payments,
      { date: "2026-12-17", qty: 2, unit: 9995 },
    ],
  });
  expect(screen.getByText("3 of 6 bought")).toBeTruthy();
  change("Item name", "Skipjack tuna");
  click("Close details");
  await waitFor(() => expect(close).toHaveBeenCalled());
  expect(save.mock.calls[1][0]).toMatchObject({
    version: 4,
    title: "Skipjack tuna",
  });
});
it("offers no Retry on a version conflict, because it can never succeed", async () => {
  const { save, close } = setup(order, 0);
  save.mockRejectedValueOnce(new ConflictError("Order was updated"));
  change("Paid per unit", "100");
  click("Update purchase");
  await screen.findByText("Order was updated");
  expect(close).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  expect(screen.getByRole("button", { name: "Discard changes" })).toBeTruthy();
});
it("updates one payment without adding a second, and protects an unsaved draft", async () => {
  const { save, close } = setup(order, 0);
  save.mockRejectedValueOnce(new Error("Server is busy"));
  change("Paid per unit", "100");
  click("Update purchase");
  await screen.findByText("Server is busy");
  expect(close).not.toHaveBeenCalled();
  click("Retry");
  await screen.findByText("Saved");
  expect(save.mock.calls[1][0].data.payments).toEqual([
    { date: "2026-12-15", qty: 1, unit: 10000 },
  ]);
});
it("uses shared confirmation before reversing a payment", async () => {
  const { save } = setup(order, 0);
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  click("Remove");
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Delete"));
  await screen.findByText("Saved");
  expect(save.mock.calls[0][0].data.payments).toEqual([]);
});
it("renders web links in an order description", () => {
  setup();
  expect(screen.getByRole("link").getAttribute("href")).toBe(
    "https://example.org/detail",
  );
});
it("opens description editing from a named button", () => {
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Description" }));
  expect(screen.getByRole("textbox", { name: "Description" })).toBeTruthy();
});
it("shows a fractional estimate with two decimals", () => {
  setup({ ...order, data: { ...order.data, estimate: 1450 } });
  expect(screen.getByLabelText("Est. unit price")).toHaveProperty(
    "value",
    "14.50",
  );
});
it("shows a whole estimate without decimals", () => {
  setup({ ...order, data: { ...order.data, estimate: 2900 } });
  expect(screen.getByLabelText("Est. unit price")).toHaveProperty(
    "value",
    "29",
  );
});
it("focuses the item name when creating a new item", () => {
  setup({ ...order, id: 0, title: "", data: { ...order.data, payments: [] } });
  expect(document.activeElement).toBe(screen.getByLabelText("Item name"));
});
it("names the purchase action Add purchase, never Log", () => {
  setup();
  expect(screen.getByRole("button", { name: "Add purchase" })).toBeTruthy();
  expect(screen.queryByText(/log purchase/i)).toBeNull();
});

it("changes the category from the shared list with icons and saves it", async () => {
  const { save } = setup();
  fireEvent.click(screen.getByRole("combobox", { name: "Category" }));
  fireEvent.click(screen.getByRole("option", { name: /Health/ }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ category: "Health" }),
      }),
    ),
  );
  expect(screen.getByText("💊")).toBeTruthy();
});
it("adds a new category from the pane and selects it", async () => {
  const { save, addCategory } = setup();
  fireEvent.click(screen.getByRole("combobox", { name: "Category" }));
  fireEvent.click(screen.getByRole("option", { name: /New category/ }));
  change("Category name", "Pets");
  click("Create");
  await waitFor(() => expect(addCategory).toHaveBeenCalledWith("Pets"));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ category: "Pets" }),
      }),
    ),
  );
});

it("offers no New category option without an addCategory handler", () => {
  setup(order, undefined, false);
  fireEvent.click(screen.getByRole("combobox", { name: "Category" }));
  expect(screen.queryByRole("option", { name: /New category/ })).toBeNull();
});

it("links to Spending for an open and a fully paid order", () => {
  const see = vi.fn();
  setup(order, undefined, true, see);
  fireEvent.click(screen.getByRole("button", { name: /See in Spending/ }));
  expect(see).toHaveBeenCalledTimes(1);
  cleanup();
  const paid: Order = {
    ...order,
    data: {
      ...order.data,
      payments: [{ date: "2026-12-15", qty: 6, unit: 1 }],
    },
  };
  setup(paid, undefined, true, see);
  expect(screen.queryByRole("button", { name: /Add purchase/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /See in Spending/ }));
  expect(see).toHaveBeenCalledTimes(2);
});

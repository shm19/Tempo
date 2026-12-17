import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  within,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { BuyingList } from "./BuyingList";
import { Confirmations } from "./Feedback";
import type { Item } from "./model";
import { defaultCategories } from "./expenseData";
import type { Order, Payment } from "./purchases";

afterEach(cleanup);
const today = "2026-12-17";
let id = 0;
const order = (
  title: string,
  patch: Partial<Order["data"]> = {},
  payments: Payment[] = [],
): Order => ({
  id: ++id,
  version: 1,
  kind: "purchase",
  title,
  date: today,
  data: {
    productId: "p-" + title,
    category: "Groceries",
    quantity: 1,
    priority: 0,
    estimate: 100,
    payments,
    ...patch,
  },
});
const done = (title: string, date: string, unit = 100) =>
  order(title, {}, [{ date, qty: 1, unit }]);
function setup(items: Item[], orderId?: number) {
  const put = vi.fn(async (o: Item | Omit<Item, "id">) => ({
    ...o,
    id: (o as Item).id || 999,
    version: ((o as Item).version ?? 0) + 1,
  })) as unknown as ReturnType<typeof vi.fn> &
    Parameters<typeof BuyingList>[0]["put"];
  const help = vi.fn(),
    remove = vi.fn(async (_: Item) => {});
  render(
    <Confirmations>
      <BuyingList
        items={items}
        today={today}
        put={put}
        remove={remove}
        guard={{ current: null }}
        help={help}
        menuButton={null}
        orderId={orderId}
      />
    </Confirmations>,
  );
  return { put, help, remove };
}
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const pick = (label: string, option: string) => {
  fireEvent.click(screen.getByRole("combobox", { name: label }));
  fireEvent.click(screen.getByRole("option", { name: option }));
};
const names = () =>
  [...document.querySelectorAll(".buyRow[data-record] .buyName")].map(
    (n) => n.firstElementChild?.nextElementSibling?.firstChild?.textContent,
  );

it("orders the to-buy rows by category, due date, priority and highest total", () => {
  setup([
    order("Apples", { due: "2026-12-30", priority: 1, estimate: 500 }),
    order("Batteries", {
      category: "Big purchases",
      due: "2026-12-20",
      priority: 3,
      quantity: 2,
      estimate: 1000,
    }),
    order("Cable", { priority: 2, estimate: 300 }),
    done("Zinc", "2026-12-01"),
  ]);
  expect(screen.getByText("To buy · 3")).toBeTruthy();
  expect(names()).toEqual(["Apples", "Cable", "Batteries"]);
  pick("Organize list", "Due date");
  expect(names()).toEqual(["Batteries", "Apples", "Cable"]);
  pick("Organize list", "Priority");
  expect(names()).toEqual(["Batteries", "Cable", "Apples"]);
  pick("Organize list", "Highest total");
  expect(names()).toEqual(["Batteries", "Apples", "Cable"]);
});

it("groups purchased orders by day, pages 20 at a time and searches every month", () => {
  const rows = [
    ...Array.from({ length: 22 }, (_, i) =>
      done("Item " + String(i).padStart(2, "0"), "2026-12-10"),
    ),
    ...Array.from({ length: 3 }, (_, i) => done("Late " + i, "2026-12-11")),
    done("Zinc", "2026-03-05"),
  ];
  setup(rows);
  click("Purchased");
  const days = () => document.querySelectorAll(".buyDay").length;
  const listed = () => document.querySelectorAll("[data-record]").length;
  expect(screen.getByText("1–20 of 25 completed")).toBeTruthy();
  expect(listed()).toBe(20);
  expect(days()).toBe(2);
  expect(screen.queryByText("Zinc")).toBeNull();
  click("Next page");
  expect(screen.getByText("21–25 of 25 completed")).toBeTruthy();
  expect(listed()).toBe(5);
  expect(days()).toBe(1);
  expect(
    (screen.getByRole("button", { name: "Next page" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  click("Previous page");
  expect(listed()).toBe(20);
  fireEvent.change(screen.getByLabelText("Search all months"), {
    target: { value: "zinc" },
  });
  expect(screen.getByText("All months")).toBeTruthy();
  expect(screen.getByText("1 completed")).toBeTruthy();
  expect(screen.getByText("Zinc")).toBeTruthy();
});

it("reuses the saved product id and last paid price for a repeat order", async () => {
  const milk = done("Milk", "2026-12-01", 250);
  milk.data.productId = "milk-id";
  const { put } = setup([milk, order("Soap")]);
  click("Add item");
  click(/Milk/);
  click("Add purchase");
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toMatchObject({
    kind: "purchase",
    title: "Milk",
    data: { productId: "milk-id", estimate: 250, quantity: 1, payments: [] },
  });
});

it("saves a new category to the shared list and rejects a duplicate name", async () => {
  const { put, help } = setup([order("Soap")]);
  const create = async (name: string) => {
    click("New category");
    fireEvent.change(screen.getByLabelText("Category name"), {
      target: { value: name },
    });
    click("Create");
  };
  await create("groceries");
  await waitFor(() =>
    expect(help).toHaveBeenCalledWith(expect.any(String), true),
  );
  expect(put).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Cancel"));
  await create("Pets");
  await waitFor(() => expect(help).toHaveBeenCalledWith("Category created"));
  const saved = put.mock.calls[0][0];
  expect(saved.kind).toBe("settings");
  expect(saved.data.expenseCategories).toEqual([
    ...defaultCategories,
    { name: "Pets" },
  ]);
  expect(put.mock.calls[0][1]).toBe(true);
});

it("groups the to-buy list by category with its icon, hiding empty categories", () => {
  setup([
    order("Soap", { category: "Home" }),
    order("Bone", { category: "Pets" }),
  ]);
  const heading = (name: string) =>
    screen.getByRole("button", {
      expanded: true,
      name: new RegExp("^" + name),
    });
  expect(heading("Home").textContent).toContain("🛋️");
  expect(heading("Pets").textContent).toContain("🏷️");
  expect(screen.queryByRole("button", { name: /^Groceries/ })).toBeNull();
});

it("removes an order through the shared confirmation and the app remove handler", async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const soap = order("Soap");
  const { remove } = setup([soap]);
  fireEvent.click(document.querySelector(".buyName")!);
  click("Remove item");
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Delete"));
  await waitFor(() => expect(remove).toHaveBeenCalled());
  expect(remove.mock.calls[0][0]).toMatchObject({ id: soap.id });
});

const milkItems = () => {
  const milk = done("Milk", "2026-12-01", 250);
  milk.data.productId = "milk-id";
  return [milk, order("Soap")];
};
const finder = () => screen.getByLabelText("Find or create item");
const enter = () => fireEvent.keyDown(finder(), { key: "Enter" });
const typeName = (value: string) =>
  fireEvent.change(finder(), { target: { value } });

it("links a repeat order to its saved item, locks the title and lets the user change it", () => {
  setup(milkItems());
  click("Add item");
  click(/Milk/);
  expect(screen.getByText(/Linked to Milk/)).toBeTruthy();
  expect(
    (screen.getByLabelText("Item name") as HTMLInputElement).readOnly,
  ).toBe(true);
  click("Change");
  expect(finder()).toBeTruthy();
  expect(screen.queryByLabelText("Item name")).toBeNull();
});

it("creates from the typed text on Enter unless the title matches a saved item exactly", () => {
  setup(milkItems());
  click("Add item");
  enter();
  expect(screen.queryByLabelText("Item name")).toBeNull();
  typeName("mil");
  enter();
  expect((screen.getByLabelText("Item name") as HTMLInputElement).value).toBe(
    "mil",
  );
  expect(screen.queryByText(/Linked to/)).toBeNull();
  click("Close details");
  click("Add item");
  typeName(" milk ");
  enter();
  expect(screen.getByText(/Linked to Milk/)).toBeTruthy();
});

it("sends the freshly saved version when a row edit flushes pending pane edits", async () => {
  const apples = order("Apples");
  const { put } = setup([apples]);
  fireEvent.click(document.querySelector(".buyName")!);
  fireEvent.change(screen.getByLabelText("Item name"), {
    target: { value: "Green apples" },
  });
  const row = document.querySelector(".buyRow[data-record]") as HTMLElement;
  fireEvent.click(within(row).getByRole("combobox", { name: "Priority" }));
  fireEvent.click(screen.getByRole("option", { name: "High" }));
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(put.mock.calls[0][0]).toMatchObject({ title: "Green apples" });
  expect(put.mock.calls[1][0]).toMatchObject({
    version: 2,
    title: "Green apples",
    data: { priority: 3 },
  });
});

it("opens the requested order, including a purchased one, when the page is entered from Expenses", () => {
  const soap = order("Soap");
  const zinc = done("Zinc", "2026-03-05");
  setup([soap, zinc], zinc.id);
  expect(screen.getByLabelText("Item name")).toHaveProperty("value", "Zinc");
  expect(
    screen.getByText("Purchased", { selector: "[aria-pressed=true]" }),
  ).toBeTruthy();
});

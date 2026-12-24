import { afterEach, beforeEach, expect, it, vi } from "vitest";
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
import type { Order, Payment } from "./purchases";

beforeEach(() => localStorage.clear());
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
const names = () =>
  [...document.querySelectorAll(".taskRow[data-record] .taskName")].map(
    (n) => n.firstElementChild?.textContent,
  );
it("opens a new item with purchase options without submitting quick capture", () => {
  const { put } = setup([]);
  click("Add item");
  const pane = within(
    screen.getByRole("region", { name: "Buying list inspector" }),
  );
  expect(pane.getByLabelText("Item name")).toBeTruthy();
  expect(pane.getByLabelText("Est. unit price")).toBeTruthy();
  expect(put).not.toHaveBeenCalled();
});

it("lists to-buy rows task-like by due date then priority, with meta and due labels", () => {
  setup([
    order("Apples", { due: "2026-12-30", priority: 1, estimate: 500 }),
    order("Batteries", {
      category: "Big purchases",
      due: "2026-12-20",
      priority: 3,
      quantity: 4,
      payments: [{ date: "2026-12-01", qty: 2, unit: 100 }],
      estimate: 1000,
    }),
    order("Cable", { priority: 2, estimate: 300, due: "2026-12-16" }),
    order("Dust", { priority: 3 }),
    done("Zinc", "2026-12-01"),
  ]);
  expect(screen.getByText("To buy · 4")).toBeTruthy();
  expect(names()).toEqual(["Cable", "Batteries", "Apples", "Dust"]);
  const row = (title: string) =>
    screen.getByText(title).closest(".taskRow") as HTMLElement;
  expect(row("Batteries").textContent).toContain("Big purchases · 2 of 4 left");
  expect(row("Apples").textContent).toContain("Groceries");
  expect(row("Apples").textContent).not.toContain("left");
  expect(row("Cable").querySelector(".red")?.textContent).toBe("Yesterday");
  expect(row("Apples").querySelector(".red")).toBeNull();
  expect(row("Batteries").dataset.level).toBe("3");
  expect(
    within(row("Batteries")).getByRole("img", { name: "High priority" }),
  ).toBeTruthy();
  expect(row("Batteries").querySelector('input[type="checkbox"]')).toBeTruthy();
});

it("drops the tiles, category headers, New category, sort menu and Insights link", () => {
  setup([order("Soap", { category: "Home" })]);
  expect(screen.queryByText("Est. remaining")).toBeNull();
  expect(screen.queryByText("Unpriced items")).toBeNull();
  expect(screen.queryByRole("button", { name: /^Home/ })).toBeNull();
  expect(screen.queryByRole("button", { name: "New category" })).toBeNull();
  expect(screen.queryByRole("combobox", { name: "Organize list" })).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Purchase insights" }),
  ).toBeNull();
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
  click(/^Purchased/);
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

it("adds an item from the add field with quantity 1 in Other, keeps focus and opens no pane", async () => {
  const { put } = setup([order("Soap")]);
  const input = screen.getByLabelText("Add an item") as HTMLInputElement;
  fireEvent.change(input, { target: { value: "Batteries" } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toMatchObject({
    kind: "purchase",
    title: "Batteries",
    date: today,
    data: { category: "Other", quantity: 1, payments: [], priority: 0 },
  });
  expect(put.mock.calls[0][0]).not.toHaveProperty("id");
  await waitFor(() => expect(input.value).toBe(""));
  await waitFor(() => expect(document.activeElement).toBe(input));
  expect(screen.queryByLabelText("Buying list inspector")).toBeNull();
});

it("picks a category with ~ for a new item and strips the token from the title", async () => {
  const { put } = setup([]);
  const input = screen.getByLabelText("Add an item") as HTMLInputElement;
  fireEvent.change(input, { target: { value: "Batteries ~ho" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(put).not.toHaveBeenCalled();
  expect(input.value).toBe("Batteries ~Home ");
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toMatchObject({
    title: "Batteries",
    data: { category: "Home", quantity: 1 },
  });
});

it("reuses the saved product id and last paid price when the typed title matches", async () => {
  const milk = done("Milk", "2026-12-01", 250);
  milk.data.productId = "milk-id";
  const { put } = setup([milk, order("Soap")]);
  const input = screen.getByLabelText("Add an item");
  fireEvent.change(input, { target: { value: " milk " } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toMatchObject({
    title: "Milk",
    data: { productId: "milk-id", estimate: 250, quantity: 1, payments: [] },
  });
});

it("ignores an empty add field and reports a failed add", async () => {
  const { put, help } = setup([]);
  const input = screen.getByLabelText("Add an item");
  fireEvent.submit(input.closest("form")!);
  expect(put).not.toHaveBeenCalled();
  await new Promise((resolve) => setTimeout(resolve));
  put.mockRejectedValueOnce(new Error("nope"));
  fireEvent.change(input, { target: { value: "x" } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() => expect(help).toHaveBeenCalledWith("Error: nope", true));
});

it("the check buys one unit at the estimate and Undo restores the payments", async () => {
  const batteries = order("Batteries", { quantity: 3, estimate: 1000 });
  const { put } = setup([batteries]);
  fireEvent.click(screen.getByLabelText("Buy one Batteries"));
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toMatchObject({
    id: batteries.id,
    data: { payments: [{ date: today, qty: 1, unit: 1000 }] },
  });
  expect(put.mock.calls[0][1]).toBe(true);
  await screen.findByText(/Bought 1 × Batteries · 10/);
  click("Undo");
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(put.mock.calls[1][0]).toMatchObject({
    id: batteries.id,
    version: 2,
    data: { payments: [] },
  });
  expect(screen.queryByText(/Bought 1/)).toBeNull();
});

it("the check opens the order pane to log a price when there is no estimate", () => {
  const { put } = setup([order("Soap", { estimate: undefined })]);
  fireEvent.click(screen.getByLabelText("Buy one Soap"));
  expect(put).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Buying list inspector")).toBeTruthy();
});

const filterButton = () =>
  screen.getByRole("button", { name: /^Filter/ }) as HTMLButtonElement;
const box = (name: RegExp) =>
  screen.getByRole("checkbox", { name }) as HTMLInputElement;
const radio = (name: string) =>
  screen.getByRole("radio", { name }) as HTMLInputElement;
const filterItems = () => [
  order("Soap", { category: "Home", priority: 3, due: "2026-12-10" }),
  order("Bulb", { category: "Home", due: "2026-12-19" }),
  order("Milk", { priority: 3 }),
  order("Tape", { category: "Home", due: "2026-12-25" }),
  done("Zinc", "2026-12-01"),
];

it("filters by category, priority and due, with counts, All and Clear", () => {
  setup(filterItems());
  expect(names()).toEqual(["Soap", "Bulb", "Tape", "Milk"]);
  fireEvent.click(filterButton());
  expect(box(/Home/).closest("label")!.textContent).toContain("3");
  fireEvent.click(box(/Home/));
  expect(names()).toEqual(["Milk"]);
  expect(filterButton().textContent).toContain("8 categories");
  fireEvent.click(screen.getByRole("button", { name: "All" }));
  fireEvent.click(radio("High"));
  expect(names()).toEqual(["Soap", "Milk"]);
  fireEvent.click(radio("Overdue"));
  expect(names()).toEqual(["Soap"]);
  fireEvent.click(radio("This week"));
  expect(names()).toEqual([]);
  for (const group of ["Priority", "Due"])
    fireEvent.click(
      within(screen.getByRole("radiogroup", { name: group })).getByRole(
        "radio",
        { name: "Any" },
      ),
    );
  expect(names()).toEqual(["Soap", "Bulb", "Tape", "Milk"]);
  expect(filterButton().textContent).toBe("Filter");
});

it("treats This week as today through the end of the week and No date separately", () => {
  setup(filterItems());
  fireEvent.click(filterButton());
  const due = within(screen.getByRole("radiogroup", { name: "Due" }));
  fireEvent.click(due.getByRole("radio", { name: "This week" }));
  expect(names()).toEqual(["Bulb"]);
  fireEvent.click(due.getByRole("radio", { name: "No date" }));
  expect(names()).toEqual(["Milk"]);
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(names()).toEqual([]);
  expect(screen.getByText("No items match this filter.")).toBeTruthy();
});

it("remembers the filter and applies it to Purchased too", () => {
  setup(filterItems());
  fireEvent.click(filterButton());
  fireEvent.click(radio("High"));
  fireEvent.click(box(/Home/));
  cleanup();
  setup(filterItems());
  expect(names()).toEqual(["Milk"]);
  expect(filterButton().textContent).toContain("High");
  click(/^Purchased/);
  expect(screen.getByText("0 completed")).toBeTruthy();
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
  fireEvent.click(document.querySelector(".taskName")!);
  click("Remove item");
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Delete"));
  await waitFor(() => expect(remove).toHaveBeenCalled());
  expect(remove.mock.calls[0][0]).toMatchObject({ id: soap.id });
});

it("sends the freshly saved version when buying one flushes pending pane edits", async () => {
  const apples = order("Apples");
  const { put } = setup([apples]);
  fireEvent.click(document.querySelector(".taskName")!);
  fireEvent.change(screen.getByLabelText("Item name"), {
    target: { value: "Green apples" },
  });
  fireEvent.click(screen.getByLabelText("Buy one Apples"));
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(put.mock.calls[0][0]).toMatchObject({ title: "Green apples" });
  expect(put.mock.calls[1][0]).toMatchObject({
    version: 2,
    title: "Green apples",
    data: { payments: [{ qty: 1, unit: 100 }] },
  });
});

it("opens the requested order, including a purchased one, when the page is entered from Expenses", () => {
  const soap = order("Soap");
  const zinc = done("Zinc", "2026-03-05");
  setup([soap, zinc], zinc.id);
  expect(screen.getByLabelText("Item name")).toHaveProperty("value", "Zinc");
  expect(
    screen.getByRole("button", { name: /^Purchased/, expanded: true }),
  ).toBeTruthy();
});

it("keeps To buy in view and the Purchased search while the section folds", () => {
  setup([order("Soap"), done("Zinc", today), done("Old", "2026-03-05")]);
  const purchased = screen.getByRole("button", { name: "Purchased · 2" });
  const archive = () =>
    screen.getByText("Zinc").closest("[hidden]") as HTMLElement | null;
  expect(purchased.getAttribute("aria-expanded")).toBe("false");
  expect(archive()).not.toBeNull();
  fireEvent.click(purchased);
  expect(purchased.getAttribute("aria-expanded")).toBe("true");
  expect(archive()).toBeNull();
  expect(screen.getByText("Soap")).toBeTruthy();
  fireEvent.change(
    screen.getByRole("searchbox", { name: "Search all months" }),
    {
      target: { value: "Old" },
    },
  );
  expect(screen.getByText("Old")).toBeTruthy();
  fireEvent.click(purchased);
  fireEvent.click(purchased);
  expect(
    screen.getByRole("searchbox", { name: "Search all months" }),
  ).toHaveProperty("value", "Old");
  expect(screen.getByText("Old")).toBeTruthy();
});

it("counts due today as This week, not Overdue, and styles it", () => {
  setup([order("Today", { due: today }), order("Past", { due: "2026-12-16" })]);
  expect(
    screen.getByText("Today", { selector: ".buyEnd span" }).className,
  ).toBe("dueToday");
  fireEvent.click(filterButton());
  fireEvent.click(radio("Overdue"));
  expect(names()).toEqual(["Past"]);
  fireEvent.click(radio("This week"));
  expect(names()).toEqual(["Today"]);
});

it("ends the Gregorian week on Sunday", () => {
  setup([
    order("Sunday", { due: "2026-12-20" }),
    order("Monday", { due: "2026-12-21" }),
  ]);
  fireEvent.click(filterButton());
  fireEvent.click(radio("This week"));
  expect(names()).toEqual(["Sunday"]);
});

it("falls back to Any for unknown stored priority and due filters", () => {
  localStorage.setItem("tempo-buying-priority", '["9"]');
  localStorage.setItem("tempo-buying-due", '["soon"]');
  setup(filterItems());
  expect(names()).toHaveLength(4);
  expect(filterButton().textContent).toBe("Filter");
});

it("shows the Purchased count and Reset filter on an empty filtered list", () => {
  setup(filterItems());
  expect(screen.getByText("Purchased · 1")).toBeTruthy();
  fireEvent.click(filterButton());
  fireEvent.click(radio("Low"));
  expect(names()).toEqual([]);
  expect(screen.getByText("Purchased · 0")).toBeTruthy();
  expect(screen.getByText("0 completed")).toBeTruthy();
  click("Reset filter");
  expect(names()).toHaveLength(4);
  expect(screen.queryByRole("button", { name: "Reset filter" })).toBeNull();
});

it("records one purchase for a double click and disables the check meanwhile", async () => {
  let release = () => {};
  const apples = order("Apples");
  const { put } = setup([apples]);
  put.mockImplementationOnce(
    (o: Item | Omit<Item, "id">) =>
      new Promise((resolve) => {
        release = () => resolve({ ...o, id: apples.id, version: 2 } as Item);
      }),
  );
  const check = screen.getByLabelText("Buy one Apples") as HTMLInputElement;
  fireEvent.click(check);
  fireEvent.click(check);
  expect(put).toHaveBeenCalledTimes(1);
  expect(check.disabled).toBe(true);
  release();
  await waitFor(() => expect(check.disabled).toBe(false));
});

it("adds one to an open order with the same title and undoes it", async () => {
  const milk = order("Milk", { quantity: 2 });
  const { put } = setup([milk]);
  const input = screen.getByLabelText("Add an item");
  fireEvent.change(input, { target: { value: "milk" } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() => expect(put).toHaveBeenCalled());
  expect(put.mock.calls[0][0]).toMatchObject({
    id: milk.id,
    data: { quantity: 3 },
  });
  await screen.findByText("Added 1 more to Milk");
  click("Undo");
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(put.mock.calls[1][0]).toMatchObject({ data: { quantity: 2 } });
});

it("does not reuse a product for a near-miss title", async () => {
  const milk = done("Milk", "2026-12-01", 250);
  milk.data.productId = "milk-id";
  const { put } = setup([milk, order("Milk shake")]);
  const input = screen.getByLabelText("Add an item");
  for (const value of ["Mil", "Milk 2%"]) {
    fireEvent.change(input, { target: { value } });
    fireEvent.submit(input.closest("form")!);
    await waitFor(() => expect(input).toHaveProperty("value", ""));
  }
  expect(put).toHaveBeenCalledTimes(2);
  for (const call of put.mock.calls) {
    expect(call[0].data.productId).not.toBe("milk-id");
    expect(call[0]).not.toHaveProperty("id");
  }
});

it("opens the order's item in Spending from the order pane", () => {
  const soap = order("Soap");
  const openSpending = vi.fn();
  render(
    <Confirmations>
      <BuyingList
        items={[soap]}
        today={today}
        put={vi.fn()}
        remove={vi.fn()}
        guard={{ current: null }}
        help={vi.fn()}
        menuButton={null}
        openSpending={openSpending}
      />
    </Confirmations>,
  );
  fireEvent.click(document.querySelector(".taskName")!);
  click(/See in Spending/);
  expect(openSpending).toHaveBeenCalledWith("p:p-Soap");
});

it("adds one more to the order whose pane is open without losing its edit", async () => {
  const milk = order("Milk", { quantity: 2 });
  const { put } = setup([milk], milk.id);
  fireEvent.change(screen.getByLabelText("Item name"), {
    target: { value: "Milk 1L" },
  });
  const input = screen.getByLabelText("Add an item");
  fireEvent.change(input, { target: { value: "milk" } });
  fireEvent.submit(input.closest("form")!);
  await screen.findByText("Added 1 more to Milk 1L");
  expect(put.mock.calls).toHaveLength(2);
  expect(put.mock.calls[0][0]).toMatchObject({ version: 1, title: "Milk 1L" });
  expect(put.mock.calls[1][0]).toMatchObject({
    version: 2,
    title: "Milk 1L",
    data: { quantity: 3 },
  });
  expect(screen.queryByLabelText("Item name")).toBeNull();
});

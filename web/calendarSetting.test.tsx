import { useState, type ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Expenses } from "./Expenses";
import { Settings } from "./Settings";
import { Habits } from "./Habits";
import { BuyingList } from "./BuyingList";
import { Spending } from "./Spending";
import { DateTimePicker } from "./DateTimePicker";
import { Weekdays } from "./Weekdays";
import { Confirmations } from "./Feedback";
import { CalendarProvider } from "./CalendarContext";
import { calendarOf } from "./calendar";
import type { Item } from "./model";
import type { Order, Payment } from "./purchases";

afterEach(cleanup);
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const today = "2026-12-17";
const lunch: Item = {
  id: 1,
  version: 1,
  kind: "expense",
  title: "Lunch",
  date: today,
  data: { amount: 900, category: "Eating out" },
};
function Host() {
  const [items, setItems] = useState<Item[]>([lunch]);
  const put = async (x: Item | Omit<Item, "id">) => {
    const saved = { ...x, id: (x as Item).id || 5, version: 2 } as Item;
    setItems((all) => [...all.filter((y) => y.id !== saved.id), saved]);
    return saved;
  };
  const common = {
    items,
    today,
    put,
    edit: () => {},
    help: () => {},
    guard: { current: null },
  };
  return (
    <CalendarProvider system={calendarOf(items)}>
      <Settings {...common} telegram={false} go={() => {}} />
      <textarea aria-label="Pending note" />
      <Confirmations>
        <Expenses
          quickInput={{ current: null }}
          {...common}
          remove={async () => {}}
          menuButton={null}
          openOrder={() => {}}
        />
      </Confirmations>
    </CalendarProvider>
  );
}
const shamsi = (ui: ReactNode) =>
  render(
    <CalendarProvider system="shamsi">
      <Confirmations>{ui}</Confirmations>
    </CalendarProvider>,
  );
it("switching to Shamsi changes visible dates and the Expenses month", async () => {
  render(<Host />);
  expect(screen.getAllByText(/Thu, Dec 17/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/December 2026/).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button", { name: "Shamsi" }));
  await waitFor(() =>
    expect(screen.getAllByText(/Thu, Azar 26/).length).toBeGreaterThan(0),
  );
  await waitFor(() =>
    expect(screen.getAllByText(/Azar 1405/).length).toBeGreaterThan(0),
  );
  expect(screen.queryByText(/December 2026/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Gregorian" }));
  await waitFor(() =>
    expect(screen.getAllByText(/Thu, Dec 17/).length).toBeGreaterThan(0),
  );
  await waitFor(() =>
    expect(screen.getAllByText(/December 2026/).length).toBeGreaterThan(0),
  );
});
it("keeps unsaved edits and the same fields when the calendar switches", async () => {
  render(<Host />);
  const note = screen.getByLabelText<HTMLTextAreaElement>("Pending note");
  const template = screen.getByLabelText("Journal template");
  fireEvent.change(note, { target: { value: "half written" } });
  fireEvent.change(template, { target: { value: "Gratitude" } });
  fireEvent.click(screen.getByRole("button", { name: "Shamsi" }));
  await waitFor(() =>
    expect(screen.getAllByText(/Azar 1405/).length).toBeGreaterThan(0),
  );
  expect(screen.getByLabelText("Pending note")).toBe(note);
  expect(screen.getByLabelText("Journal template")).toBe(template);
  expect(note.value).toBe("half written");
  expect((template as HTMLTextAreaElement).value).toBe("Gratitude");
});
it("keeps keyboard focus on the calendar control after ArrowRight", async () => {
  render(<Host />);
  const first = screen.getByRole("button", { name: "Gregorian" });
  first.focus();
  fireEvent.keyDown(first, { key: "ArrowRight" });
  await waitFor(() =>
    expect(screen.getAllByText(/Azar 1405/).length).toBeGreaterThan(0),
  );
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Shamsi" }),
  );
});
it("labels picker days with the long date in the chosen calendar", () => {
  shamsi(
    <DateTimePicker
      kind="date"
      label="Due"
      value="2026-12-17"
      onChange={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Due" }));
  const day = screen.getByRole("button", { name: "Thursday, Azar 26, 1405" });
  expect(day.getAttribute("data-day")).toBe("2026-12-17");
  expect(screen.getAllByText("S")[0]).toBeTruthy();
});
it("orders the repeat weekday chips from Saturday under Shamsi", () => {
  shamsi(<Weekdays value={[1]} onChange={() => {}} />);
  const names = screen.getAllByRole("button").map((b) => b.textContent);
  expect(names).toEqual(["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"]);
});
it("starts the Habits month grid on Saturday under Shamsi", () => {
  const habit: Item = {
    id: 20,
    version: 1,
    kind: "habit",
    title: "Play guitar",
    date: "2026-12-01",
    data: { days: [] },
  };
  shamsi(
    <Habits
      items={[habit]}
      today="2026-12-22"
      put={vi.fn()}
      edit={vi.fn()}
      help={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByText("Play guitar"));
  const first = screen.getByLabelText("Check-in 2026-12-22");
  expect(first.style.gridColumnStart).toBe("4");
  const heads = [...document.querySelectorAll(".hbGrid > small")].map(
    (n) => n.textContent,
  );
  expect(heads[0]).toBe("Sa");
  expect(screen.getByText("Dey 1405")).toBeTruthy();
});
const order = (title: string, date: string, unit: number): Order => ({
  id: unit,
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
    payments: [{ date, qty: 1, unit } as Payment],
  },
});
it("ends This week on Friday in the Buying list filter under Shamsi", () => {
  localStorage.clear();
  const open = (title: string, due: string): Item =>
    ({
      ...order(title, "2026-12-01", 100),
      data: { ...order(title, "2026-12-01", 100).data, payments: [], due },
    }) as Item;
  shamsi(
    <BuyingList
      items={[open("Friday", "2026-12-18"), open("Saturday", "2026-12-19")]}
      today={today}
      put={vi.fn()}
      remove={vi.fn()}
      guard={{ current: null }}
      help={vi.fn()}
      menuButton={null}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
  fireEvent.click(screen.getByRole("radio", { name: "This week" }));
  expect(screen.getByText("Friday")).toBeTruthy();
  expect(screen.queryByText("Saturday")).toBeNull();
  localStorage.clear();
});
it("groups Purchased by the Shamsi month", () => {
  shamsi(
    <BuyingList
      items={[
        order("Early", "2026-11-21", 300),
        order("First", "2026-11-22", 500),
        order("Last", "2026-12-21", 100),
        order("Next", "2026-12-22", 700),
      ]}
      today={today}
      put={vi.fn()}
      remove={vi.fn()}
      guard={{ current: null }}
      help={vi.fn()}
      menuButton={null}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /^Purchased/ }));
  expect(screen.getByText("First")).toBeTruthy();
  expect(screen.getByText("Last")).toBeTruthy();
  expect(screen.queryByText("Early")).toBeNull();
  expect(screen.queryByText("Next")).toBeNull();
  expect(screen.getByText("2 completed")).toBeTruthy();
});
it("uses the Shamsi month on the Limits screen", () => {
  const expense = (date: string, amount: number, id: number): Item => ({
    id,
    version: 1,
    kind: "expense",
    title: "Shop" + id,
    date,
    data: { amount, category: "Groceries" },
  });
  const prefs: Item = {
    id: 500,
    version: 1,
    kind: "settings",
    title: "Preferences",
    date: today,
    data: {
      reminder: "",
      expenseCategories: [
        { name: "Groceries", icon: "🛒", limit: 10000 },
        { name: "Other", icon: "📦" },
      ],
    },
  };
  shamsi(
    <Spending
      items={[
        prefs,
        expense("2026-11-21", 2000, 1),
        expense("2026-11-25", 8500, 2),
        expense("2026-12-22", 700, 3),
      ]}
      today={today}
      put={vi.fn()}
      help={vi.fn()}
      menuButton={null}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Limits" }));
  expect(screen.getByText(/Azar 1405: 85 of 100/)).toBeTruthy();
});

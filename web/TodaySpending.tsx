import { useRef, useState, type ReactNode } from "react";
import {
  Check,
  ChevronLeft,
  CircleCheck,
  Clock3,
  Plus,
  Undo2,
} from "lucide-react";
import { useCalendar } from "./CalendarContext";
import { dayKey, type Draft, type ExpenseCategory, type Item } from "./model";
import { Dropdown } from "./Dropdown";
import { ExpenseRow } from "./ExpenseRow";
import { dateName, guessCategory, total, type Row } from "./expenseData";
import { count } from "./SpendingParts";
import { money, parsePrice } from "./purchases";
import "./BuyingList.css";
import "./Expenses.css";

type Props = {
  today: string;
  rows: Row[];
  categories: ExpenseCategory[];
  marked: boolean;
  reminder: string;
  unmark: () => void;
  noSpend: () => void;
  put: (x: Item | Draft, quiet?: boolean) => Promise<Item>;
  help: (text: string, error?: boolean) => void;
  menuButton: ReactNode;
  open: (row: Row) => void;
  back: () => void;
  done: () => void;
  changeReminder: () => void;
};

export function TodaySpending({
  today,
  rows,
  categories,
  marked,
  reminder,
  unmark,
  noSpend,
  put,
  help,
  menuButton,
  open,
  back,
  done,
  changeReminder,
}: Props) {
  const cal = useCalendar();
  const [amount, setAmount] = useState(""),
    [description, setDescription] = useState(""),
    [picked, pick] = useState<string>(),
    [saving, setSaving] = useState(false);
  const amountInput = useRef<HTMLInputElement>(null),
    adding = useRef(false);
  const category = picked ?? guessCategory(description, categories);
  const cents = parsePrice(amount);
  async function add() {
    if (adding.current) return;
    if (!cents) {
      help("Enter the amount spent.", true);
      amountInput.current?.focus();
      return;
    }
    adding.current = true;
    setSaving(true);
    try {
      await put(
        {
          kind: "expense",
          title: description.trim() || category,
          date: dayKey(new Date()),
          data: { amount: cents, category },
        },
        true,
      );
      setAmount("");
      setDescription("");
      pick(undefined);
    } catch (e) {
      help(e instanceof Error ? e.message : String(e), true);
    } finally {
      adding.current = false;
      setSaving(false);
      requestAnimationFrame(() => amountInput.current?.focus());
    }
  }
  const complete = rows.length > 0 || marked;
  return (
    <div className="buyPage">
      <section className="buyMain todayPage">
        <div className="buyHeader">
          {menuButton}
          <h1>Today’s spending</h1>
          <small>{dateName(today, cal)}</small>
          <span className={"todayState" + (complete ? " done" : "")}>
            {marked && !rows.length
              ? "No spend"
              : rows.length
                ? "Added"
                : "Not added yet"}
          </span>
          <button onClick={back}>
            <ChevronLeft />
            <span>Expenses</span>
          </button>
        </div>
        {marked ? (
          <section className="todayNone">
            <CircleCheck />
            <div>
              <h3>No spend today</h3>
              <p className="limitsLead">
                The day is done. If something comes up later, add it anyway.
              </p>
              <div className="flex">
                <button onClick={unmark}>
                  <Plus />
                  <span>Add an expense</span>
                </button>
                <button onClick={unmark}>
                  <Undo2 />
                  <span>Undo</span>
                </button>
              </div>
            </div>
          </section>
        ) : (
          <form
            className="todayForm"
            onSubmit={(e) => {
              e.preventDefault();
              void add();
            }}
          >
            <input
              className="todayAmount"
              inputMode="decimal"
              autoComplete="off"
              autoFocus
              placeholder="0"
              aria-label="Amount"
              ref={amountInput}
              disabled={saving}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <div className="todayRow">
              <input
                dir="auto"
                autoComplete="off"
                maxLength={120}
                placeholder="What was it for?"
                aria-label="Description"
                disabled={saving}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <Dropdown
                label="Category"
                value={category}
                disabled={saving}
                options={categories.map((c) => ({
                  value: c.name,
                  label: c.name,
                  icon: <span aria-hidden="true">{c.icon || "🏷️"}</span>,
                }))}
                onChange={(value) => {
                  pick(value);
                  amountInput.current?.focus();
                }}
              />
            </div>
            <div className="todayRow">
              <small className="grow">
                Enter saves it and clears the form for the next one.
              </small>
              <button className="primary" disabled={saving}>
                <Plus />
                <span>Add</span>
              </button>
            </div>
          </form>
        )}
        <h3 className="expenseDay">
          <span>Added today</span>
          <small>
            {count(rows.length, "expense")} · {money(total(rows))}
          </small>
        </h3>
        {rows.length ? (
          [...rows]
            .sort((a, b) => b.seq - a.seq)
            .map((r) => (
              <ExpenseRow
                key={r.key}
                row={r}
                categories={categories}
                open={open}
              />
            ))
        ) : (
          <p className="buyEmpty">Nothing added yet today.</p>
        )}
        <div className="todayFoot">
          <button disabled={complete} onClick={noSpend}>
            <CircleCheck />
            <span>No spend today</span>
          </button>
          <button className="primary" disabled={!complete} onClick={done}>
            <Check />
            <span>Done for today</span>
          </button>
        </div>
        <p className="todayRemind">
          <Clock3 />
          {reminder
            ? "Evening reminder at " + reminder
            : "Evening reminder is off"}
          <button onClick={changeReminder}>Change</button>
        </p>
      </section>
    </div>
  );
}

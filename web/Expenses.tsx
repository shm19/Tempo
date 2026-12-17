import { useMemo, useRef, useState, type ReactNode } from "react";
import { Dot, Plus, Wallet } from "lucide-react";
import { dayKey, type Draft, type Item } from "./model";
import { preference } from "./Personal";
import { useCalendar, useMonth } from "./CalendarContext";
import { Alert } from "./Feedback";
import { SearchBox } from "./SearchBox";
import type { Proceed, SaveGuard } from "./Autosave";
import { ExpensePane, type ExpenseDraft } from "./ExpensePane";
import {
  byDay,
  categoriesOf,
  categoryIcon,
  dayLabel,
  expenseRows,
  inMonth,
  isExpense,
  markNoSpend,
  matches,
  monthsOf,
  otherCategory,
  parseQuickAdd,
  todayDone,
  total,
  type Row,
} from "./expenseData";
import { ExpenseRow } from "./ExpenseRow";
import { CaptureField } from "./CaptureField";
import {
  FilterMenu,
  FilterSection,
  pickSummary,
  useStoredList,
} from "./FilterMenu";
import { useSettingsWrite } from "./useSettingsWrite";
import { MonthPicker, count } from "./SpendingParts";
import { money } from "./purchases";
import "./BuyingList.css";
import "./Expenses.css";

type Props = {
  items: Item[];
  today: string;
  put: (x: Item | Draft, quiet?: boolean) => Promise<Item>;
  remove: (x: Item, quiet?: boolean) => Promise<void>;
  guard: SaveGuard;
  help: (text: string, error?: boolean) => void;
  menuButton: ReactNode;
  openOrder: (id: number) => void;
  expenseId?: number;
};

export function Expenses({
  items,
  today,
  put,
  remove,
  guard,
  help,
  menuButton,
  openOrder,
  expenseId,
}: Props) {
  const cal = useCalendar();
  const target = items.find((x) => x.id === expenseId && isExpense(x));
  const [month, setMonth] = useMonth(({ monthKey }) =>
    monthKey(target?.date ?? today),
  );
  const [query, search] = useState(""),
    [quick, setQuick] = useState(""),
    [pane, setPane] = useState<ExpenseDraft | undefined>(
      target as ExpenseDraft | undefined,
    ),
    [fresh, setFresh] = useState(0),
    [saving, setSaving] = useState(false),
    [added, setAdded] = useState<Item>(),
    [notice, setNotice] = useState<{ text: string; undo?: () => void }>();
  const adding = useRef(false),
    quickInput = useRef<HTMLInputElement>(null);
  const prefs = preference(items, today);
  const categories = categoriesOf(prefs.data.expenseCategories);
  const rows = useMemo(
    () => expenseRows(items, categories),
    [items, categories],
  );
  const months = monthsOf(rows, today, month, cal);
  const monthly = inMonth(rows, month, cal);
  const q = query.trim();
  const searched = q ? rows.filter((r) => matches(r, q, cal)) : monthly;
  const names = categories.map((c) => c.name);
  for (const r of searched)
    if (!names.includes(r.category)) names.push(r.category);
  const [hidden, hide] = useStoredList("tempo-expense-filter", names);
  const picked = names.filter((n) => !hidden.includes(n));
  const shown = searched.filter((r) => picked.includes(r.category));
  const viewed = cal.monthLabel(month);
  const settings = useSettingsWrite(prefs, put, help);
  const done = todayDone(items, today);
  const { write } = settings;
  const current = pane?.id
    ? ((items.find((x) => x.id === pane.id && isExpense(x)) as
        ExpenseDraft | undefined) ?? pane)
    : pane;
  function leave(next: Proceed) {
    if (guard.current) guard.current(next);
    else next();
  }
  function draft(title: string, categoryName: string) {
    leave(() => {
      setFresh((n) => n + 1);
      setPane({
        kind: "expense",
        title,
        date: today,
        data: { amount: 0, category: categoryName },
      });
    });
  }
  const pick = (m: string) => leave(() => setMonth(m));
  async function save(x: ExpenseDraft) {
    const saved = await put(
      x.id
        ? (x as Item)
        : { kind: "expense", title: x.title, date: x.date, data: x.data },
      !!x.id,
    );
    if (!isExpense(saved)) throw Error("Unexpected expense response");
    setPane(saved);
    setMonth(cal.monthKey(saved.date));
    return saved;
  }
  async function addQuick() {
    if (adding.current) return;
    const parsed = parseQuickAdd(quick, categories);
    if (!parsed) return;
    if (!parsed.amount) {
      draft(parsed.description, parsed.category);
      setQuick("");
      return;
    }
    adding.current = true;
    setSaving(true);
    const date = dayKey(new Date());
    try {
      const saved = await put(
        {
          kind: "expense",
          title: parsed.description,
          date,
          data: { amount: parsed.amount, category: parsed.category },
        },
        true,
      );
      setAdded(saved);
      window.setTimeout(
        () => setAdded((a) => (a === saved ? undefined : a)),
        10000,
      );
      setQuick("");
      setMonth(cal.monthKey(date));
      search("");
      hide([]);
    } catch (e) {
      help(e instanceof Error ? e.message : String(e), true);
    } finally {
      adding.current = false;
      setSaving(false);
      requestAnimationFrame(() => quickInput.current?.focus());
    }
  }
  function open(row: Row) {
    leave(() => {
      if (row.order) openOrder(row.order.id);
      else if (row.expense) setPane(row.expense);
    });
  }
  function announce(text: string, undo?: () => void) {
    const next = { text, undo };
    setNotice(next);
    window.setTimeout(
      () => setNotice((n) => (n === next ? undefined : n)),
      10000,
    );
  }
  const unmark = () =>
    write((d) => ({
      noSpendDays: markNoSpend(d.noSpendDays, today, false),
    }));
  const noSpend = () => {
    void write((d) => ({
      noSpendDays: markNoSpend(d.noSpendDays, today, true),
    })).then((ok) => ok && announce("Today marked as no spend", unmark));
  };
  const toast = notice && (
    <Alert dismiss={() => setNotice(undefined)}>
      {notice.text}{" "}
      {notice.undo && (
        <button
          type="button"
          className="mint"
          onClick={() => {
            void notice.undo?.();
            setNotice(undefined);
          }}
        >
          Undo
        </button>
      )}
    </Alert>
  );
  return (
    <div className={"buyPage" + (pane ? " hasOrder" : "")}>
      <section className="buyMain">
        <div className="buyHeader">
          {menuButton}
          <Wallet />
          <h1>Expenses</h1>
          <span className="grow" />
          <MonthPicker
            months={months}
            month={month}
            pick={pick}
            all={q !== ""}
          />
          <SearchBox
            label="Search all months"
            placeholder="Search all months"
            value={query}
            set={search}
          />
        </div>
        <div className="addLine">
          <CaptureField
            value={quick}
            set={setQuick}
            submit={addQuick}
            label="Add an expense, for example 44.60 groceries"
            placeholder="Add an expense, e.g. 44.60 groceries"
            buttonLabel="Add expense from text"
            disabled={saving}
            inputRef={quickInput}
            trailing={
              <button
                type="button"
                className="secondary"
                onClick={() => draft("", otherCategory)}
              >
                <Plus />
                <span>Add expense</span>
              </button>
            }
          />
        </div>
        {!done && month === cal.monthKey(today) && !q && (
          <p className="todayLine" role="status">
            <Dot />
            <span>Nothing added for today</span>
            <span aria-hidden="true">·</span>
            <button onClick={noSpend}>No spend today</button>
          </p>
        )}
        <div className="listBar">
          <span className="expenseCount">
            {q
              ? count(shown.length, "result") + " across all months"
              : count(shown.length, "expense")}{" "}
            · <b>{money(total(shown))}</b>
          </span>
          <FilterMenu
            label="Filter expenses"
            summary={pickSummary(picked, names.length, "categories")}
          >
            <FilterSection
              title="Categories"
              options={names.map((name) => ({
                value: name,
                label: name,
                icon: categoryIcon(categories, name),
                count: searched.filter((r) => r.category === name).length,
              }))}
              picked={picked}
              change={(next) => hide(names.filter((n) => !next.includes(n)))}
            />
          </FilterMenu>
        </div>
        {!shown.length && (
          <p className="buyEmpty">
            {!picked.length ? (
              <>
                No categories ticked.{" "}
                <button onClick={() => hide([])}>Show all</button>
              </>
            ) : q ? (
              "No expenses match your search."
            ) : (
              "No expenses in " + viewed + "."
            )}
          </p>
        )}
        {byDay(shown).map((day) => (
          <section key={day.date}>
            <h3 className="expenseDay">
              <span>{dayLabel(day.date, today, q !== "", cal)}</span>
              <small>
                {day.rows.length} · {money(day.total)}
              </small>
            </h3>
            {day.rows.map((r) => (
              <ExpenseRow
                key={r.key}
                row={r}
                categories={categories}
                pressed={r.expense?.id === current?.id}
                open={open}
              />
            ))}
          </section>
        ))}
      </section>
      {toast}
      {added && (
        <Alert dismiss={() => setAdded(undefined)}>
          Added {money(added.data.amount ?? 0)} · {added.data.category}{" "}
          <button
            type="button"
            className="mint"
            onClick={() => {
              setAdded(undefined);
              void remove(
                items.find((x) => x.id === added.id) ?? added,
                true,
              ).catch((e) =>
                help(e instanceof Error ? e.message : String(e), true),
              );
            }}
          >
            Undo
          </button>
        </Alert>
      )}
      {current && (
        <section className="buyPane" aria-label="Expense inspector">
          <ExpensePane
            key={current.id ?? "new" + fresh}
            expense={current}
            categories={categories}
            today={today}
            save={save}
            remove={async (x) => {
              await remove(x);
              setPane(undefined);
            }}
            close={() => setPane(undefined)}
            guard={guard}
          />
        </section>
      )}
    </div>
  );
}

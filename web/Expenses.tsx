import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  CalendarDays,
  ChartColumn,
  Plus,
  Settings2,
  Wallet,
} from "lucide-react";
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
  categoryTotals,
  dayLabel,
  expenseRows,
  inMonth,
  isExpense,
  markNoSpend,
  matches,
  spendingReminderOf,
  monthsOf,
  otherCategory,
  parseQuickAdd,
  todayDone,
  total,
  type Row,
} from "./expenseData";
import { ExpenseRow } from "./ExpenseRow";
import { Limits } from "./Limits";
import { TodaySpending } from "./TodaySpending";
import { useSettingsWrite } from "./useSettingsWrite";
import { MonthPicker, SpendingTiles, count } from "./SpendingParts";
import { money } from "./purchases";
import "./BuyingList.css";
import "./Expenses.css";

type Props = {
  items: Item[];
  today: string;
  put: (x: Item | Draft, quiet?: boolean) => Promise<Item>;
  remove: (x: Item) => Promise<void>;
  guard: SaveGuard;
  help: (text: string, error?: boolean) => void;
  menuButton: ReactNode;
  openOrder: (id: number) => void;
  openSpending: (month: string) => void;
  daily: boolean;
  setDaily: (open: boolean) => void;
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
  openSpending,
  daily,
  setDaily,
}: Props) {
  const cal = useCalendar();
  const [month, setMonth] = useMonth(({ monthKey }) => monthKey(today));
  const [query, search] = useState(""),
    [category, filter] = useState(""),
    [quick, setQuick] = useState(""),
    [pane, setPane] = useState<ExpenseDraft>(),
    [fresh, setFresh] = useState(0),
    [saving, setSaving] = useState(false),
    [added, setAdded] = useState<Item>(),
    [limits, showLimits] = useState(false),
    [notice, setNotice] = useState<{ text: string; undo?: () => void }>();
  const adding = useRef(false),
    quickInput = useRef<HTMLInputElement>(null);
  const prefs = preference(items, today);
  const categories = categoriesOf(prefs.data.expenseCategories);
  const mapping = prefs.data.groupCategories;
  const rows = useMemo(
    () => expenseRows(items, categories, mapping),
    [items, categories, mapping],
  );
  const months = monthsOf(rows, today, month, cal);
  const monthly = inMonth(rows, month, cal);
  const q = query.trim();
  const searched = q ? rows.filter((r) => matches(r, q, cal)) : monthly;
  const shown = searched.filter((r) => !category || r.category === category);
  const viewed = cal.monthLabel(month);
  const settings = useSettingsWrite(prefs, put, help);
  const noSpendMark = !!prefs.data.noSpendDays?.includes(today);
  const spentToday = rows.some((r) => r.date === today);
  const done = todayDone(items, today);
  const { write } = settings;
  const marked = noSpendMark && !spentToday;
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
    try {
      const saved = await put(
        {
          kind: "expense",
          title: parsed.description,
          date: dayKey(new Date()),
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
      setMonth(cal.monthKey(today));
      search("");
      filter("");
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
  const todayRows = rows.filter((r) => r.date === today);
  const finish = () => {
    setDaily(false);
    announce(
      todayRows.length
        ? "Today added · " + money(total(todayRows))
        : "Today marked as no spend",
    );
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
  const openDaily = () =>
    leave(() => {
      setPane(undefined);
      setDaily(true);
    });
  if (daily)
    return (
      <>
        <TodaySpending
          today={today}
          rows={todayRows}
          categories={categories}
          marked={marked}
          reminder={spendingReminderOf(prefs.data)}
          unmark={() => void unmark()}
          noSpend={noSpend}
          put={put}
          help={help}
          menuButton={menuButton}
          open={(row) => {
            setDaily(false);
            open(row);
          }}
          back={() => setDaily(false)}
          done={finish}
          changeReminder={() => {
            setDaily(false);
            showLimits(true);
          }}
        />
        {toast}
      </>
    );
  if (limits)
    return (
      <Limits
        items={items}
        today={today}
        rows={rows}
        categories={categories}
        prefs={prefs}
        settings={settings}
        help={help}
        menuButton={menuButton}
        back={() => showLimits(false)}
      />
    );
  return (
    <div className={"buyPage" + (pane ? " hasOrder" : "")}>
      <section className="buyMain">
        <div className="buyHeader">
          {menuButton}
          <Wallet />
          <h1>Expenses</h1>
          <form
            className="expenseQuick"
            onSubmit={(e) => {
              e.preventDefault();
              void addQuick();
            }}
          >
            <Plus />
            <input
              dir="auto"
              autoComplete="off"
              aria-label="Quick add an expense, for example 44.60 groceries"
              placeholder="Quick add · 44.60 groceries"
              ref={quickInput}
              disabled={saving}
              value={quick}
              onChange={(e) => setQuick(e.target.value)}
            />
          </form>
          <button
            onClick={() =>
              leave(() => {
                setPane(undefined);
                showLimits(true);
              })
            }
          >
            <Settings2 />
            <span>Limits</span>
          </button>
          <button onClick={openDaily}>
            <CalendarDays />
            <span>Add today</span>
          </button>
          <button className="primary" onClick={() => draft("", otherCategory)}>
            <Plus />
            <span>Add expense</span>
          </button>
        </div>
        {!done && (
          <div className="todayBanner" role="status">
            <CalendarDays />
            <span className="grow">
              <b>Today’s spending isn’t added yet</b>
              <small>Add what you spent, or mark the day as no spend.</small>
            </span>
            <button className="primary" onClick={openDaily}>
              <Plus />
              <span>Add now</span>
            </button>
            <button onClick={noSpend}>No spend today</button>
          </div>
        )}
        <SpendingTiles rows={rows} month={month} today={today} />
        <div className="buyTools">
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
          <button onClick={() => leave(() => openSpending(month))}>
            <ChartColumn />
            <span>Spending</span>
          </button>
        </div>
        <div
          className="expenseChips"
          role="group"
          aria-label="Filter by category"
        >
          <button aria-pressed={!category} onClick={() => filter("")}>
            All <small>{searched.length}</small>
          </button>
          {categoryTotals(searched, categories).map((c) => (
            <button
              key={c.name}
              aria-pressed={category === c.name}
              onClick={() => filter(category === c.name ? "" : c.name)}
            >
              <span aria-hidden="true">{c.icon}</span> {c.name}{" "}
              <small>{money(c.total)}</small>
            </button>
          ))}
        </div>
        {!shown.length ? (
          <p className="buyEmpty">
            {q
              ? "No expenses match your search."
              : "No " +
                (category ? category + " expenses" : "expenses") +
                " in " +
                viewed +
                "."}
          </p>
        ) : (
          <div className="expenseCount">
            <span>
              {q
                ? count(shown.length, "result") + " across all months"
                : count(shown.length, "expense")}
              {category && " in " + category}
            </span>
            <b>{money(total(shown))}</b>
          </div>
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
              void remove(added).catch((e) =>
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

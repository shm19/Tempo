import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlignLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Paperclip,
  Plus,
  ReceiptText,
  Settings2,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { displayDate, type Draft, type Item } from "./model";
import { preference } from "./Personal";
import { Dropdown } from "./Dropdown";
import { Alert } from "./Feedback";
import { SearchBox } from "./SearchBox";
import type { Proceed, SaveGuard } from "./Autosave";
import { ExpensePane, type ExpenseDraft } from "./ExpensePane";
import {
  byDay,
  categoriesOf,
  categoryIcon,
  categoryTotals,
  comparison,
  coverage,
  dayLabel,
  expenseRows,
  inMonth,
  isExpense,
  matches,
  monthName,
  monthsOf,
  otherCategory,
  parseQuickAdd,
  total,
  type Row,
} from "./expenseData";
import { Limits } from "./Limits";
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
};
const count = (n: number, word: string) =>
  n + " " + word + (n === 1 ? "" : "s");

export function Expenses({
  items,
  today,
  put,
  remove,
  guard,
  help,
  menuButton,
  openOrder,
}: Props) {
  const [month, setMonth] = useState(today.slice(0, 7)),
    [query, search] = useState(""),
    [category, filter] = useState(""),
    [quick, setQuick] = useState(""),
    [pane, setPane] = useState<ExpenseDraft>(),
    [fresh, setFresh] = useState(0),
    [saving, setSaving] = useState(false),
    [added, setAdded] = useState<Item>(),
    [limits, showLimits] = useState(false);
  const adding = useRef(false),
    quickInput = useRef<HTMLInputElement>(null);
  const prefs = preference(items, today);
  const categories = categoriesOf(prefs.data.expenseCategories);
  const mapping = prefs.data.groupCategories;
  const rows = useMemo(
    () => expenseRows(items, categories, mapping),
    [items, categories, mapping],
  );
  const months = monthsOf(rows, today, month);
  const monthly = inMonth(rows, month);
  const q = query.trim();
  const searched = q ? rows.filter((r) => matches(r, q)) : monthly;
  const shown = searched.filter((r) => !category || r.category === category);
  const viewed = monthName(month);
  const spent = total(monthly);
  const versus = comparison(rows, month, today);
  const cover = coverage(month, today, spent);
  const current = pane?.id
    ? ((items.find((x) => x.id === pane.id && isExpense(x)) as
        ExpenseDraft | undefined) ?? pane)
    : pane;
  const at = months.indexOf(month);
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
    setMonth(saved.date.slice(0, 7));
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
          date: today,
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
      setMonth(today.slice(0, 7));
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
  const percent = versus.percent;
  if (limits)
    return (
      <Limits
        items={items}
        today={today}
        rows={rows}
        categories={categories}
        prefs={prefs}
        put={put}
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
          <button className="primary" onClick={() => draft("", otherCategory)}>
            <Plus />
            <span>Add expense</span>
          </button>
        </div>
        <div className="buyCards">
          <div>
            <small>
              <ReceiptText />
              {cover.current
                ? "Spent this month"
                : "Spent in " + monthName(month)}
            </small>
            <strong>{money(spent)}</strong>
            <em>{count(monthly.length, "expense")}</em>
          </div>
          <div>
            <small>
              {percent !== undefined && percent < 0 ? (
                <TrendingDown />
              ) : (
                <TrendingUp />
              )}
              vs {monthName(versus.previous)}
            </small>
            <strong>
              {percent === undefined
                ? "—"
                : (percent > 0 ? "+" : percent < 0 ? "−" : "") +
                  Math.abs(percent) +
                  "%"}
            </strong>
            <em>
              {versus.current
                ? displayDate(month + "-01", { month: "short" }) +
                  " 1–" +
                  cover.days +
                  ": "
                : ""}
              {money(versus.now)} vs {money(versus.before)}
            </em>
          </div>
          <div>
            <small>
              <CalendarDays />
              Days covered
            </small>
            <strong>
              {cover.days} of {cover.length} days
            </strong>
            <progress
              aria-label="Days covered"
              value={cover.days}
              max={cover.length}
            />
            <em>
              {cover.current ? cover.left + " days left" : "Whole month"} ·{" "}
              {money(cover.perDay)} a day
            </em>
          </div>
        </div>
        <div className="buyTools">
          <div className="expenseMonth">
            <button
              aria-label="Previous month"
              disabled={q !== "" || at >= months.length - 1}
              onClick={() => pick(months[at + 1])}
            >
              <ChevronLeft />
            </button>
            {q ? (
              <span>All months</span>
            ) : (
              <Dropdown
                label="Month"
                value={month}
                options={months.map((value) => ({
                  value,
                  label: monthName(value),
                }))}
                onChange={pick}
              />
            )}
            <button
              aria-label="Next month"
              disabled={q !== "" || at <= 0}
              onClick={() => pick(months[at - 1])}
            >
              <ChevronRight />
            </button>
          </div>
          <SearchBox
            label="Search all months"
            placeholder="Search all months"
            value={query}
            set={search}
          />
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
              <span>{dayLabel(day.date, today, q !== "")}</span>
              <small>
                {day.rows.length} · {money(day.total)}
              </small>
            </h3>
            {day.rows.map((r) => (
              <button
                key={r.key}
                className="expenseRow"
                data-record={r.expense?.id}
                aria-pressed={
                  r.expense ? r.expense.id === current?.id : undefined
                }
                title={r.order ? "Open this Buying list order" : "Edit expense"}
                onClick={() => open(r)}
              >
                <span className="expenseDate">
                  {displayDate(r.date, { month: "short", day: "numeric" })}
                </span>
                <span className="buyArt">{r.icon}</span>
                <span className="expenseWhat">
                  <bdi>{r.description}</bdi>
                  <small>
                    {r.order && (
                      <span className="expenseTag">
                        <ShoppingBag />
                        Buying list
                      </span>
                    )}
                    {r.qty !== undefined && r.qty > 1 && (
                      <span>
                        {r.qty} × {money(r.unit ?? 0)}
                      </span>
                    )}
                    {r.note && (
                      <span>
                        <AlignLeft />
                        <bdi>{r.note}</bdi>
                      </span>
                    )}
                    {r.receipt && (
                      <span>
                        <Paperclip />
                        Receipt
                      </span>
                    )}
                  </small>
                </span>
                <span className="expenseCategory">
                  <span aria-hidden="true">
                    {categoryIcon(categories, r.category)}
                  </span>{" "}
                  {r.category}
                </span>
                <b>{money(r.amount)}</b>
              </button>
            ))}
          </section>
        ))}
      </section>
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

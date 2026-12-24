import { useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { shift, type Draft, type Item } from "./model";
import { preference } from "./preference";
import { Dropdown } from "./Dropdown";
import { useCalendar, useMonth } from "./CalendarContext";
import { PriorityFlag } from "./Priority";
import { CaptureField } from "./CaptureField";
import { extractCategory, useTokenMenu } from "./TokenMenu";
import { Alert } from "./Feedback";
import {
  FilterChoice,
  FilterMenu,
  FilterSection,
  pickSummary,
  useStoredList,
} from "./FilterMenu";
import type { Proceed, SaveGuard } from "./Autosave";
import { SearchBox } from "./SearchBox";
import { categoriesOf, categoryIcon, productKey } from "./expenseData";
import { OrderPane } from "./OrderPane";
import { clearPaneGhosts, closePane } from "./paneClose";
import {
  catalog,
  isOrder,
  lastDay,
  money,
  newOrder,
  productIcon,
  remaining,
  spent,
  type Order,
} from "./purchases";
import "./BuyingList.css";

type Props = {
  items: Item[];
  today: string;
  put: (o: Item | Draft, quiet?: boolean) => Promise<Item>;
  remove: (o: Item) => Promise<void>;
  guard: SaveGuard;
  help: (text: string, error?: boolean) => void;
  menuButton: ReactNode;
  orderId?: number;
  openSpending?: (item: string) => void;
};
type Selection = { order: Order; paymentIndex?: number };
const priorities = [
  { value: "3", label: "High" },
  { value: "2", label: "Medium" },
  { value: "1", label: "Low" },
  { value: "0", label: "No priority" },
];
const dues = [
  { value: "overdue", label: "Overdue" },
  { value: "week", label: "This week" },
  { value: "none", label: "No date" },
];
const compare = (a: string, b: string) => a.localeCompare(b);
const pageSize = 20;

function Archive({
  orders,
  month,
  setMonth,
  open,
  active,
  today,
}: {
  orders: Order[];
  month: string;
  setMonth: (m: string) => void;
  open: (o: Order) => void;
  active?: number;
  today: string;
}) {
  const { monthKey, monthLabel, displayDate } = useCalendar();
  const dateName = (date: string) =>
    displayDate(date, { year: "numeric", month: "short", day: "numeric" });
  const [query, search] = useState(""),
    [page, to] = useState(0);
  const dates = useMemo(
    () =>
      orders
        .map((o) => ({ o, date: lastDay(o) }))
        .sort((a, b) => compare(b.date, a.date) || b.o.id - a.o.id),
    [orders],
  );
  const months = [
    ...new Set([monthKey(today), month, ...dates.map((r) => monthKey(r.date))]),
  ]
    .sort()
    .reverse();
  const q = query.trim().toLocaleLowerCase();
  const rows = dates.filter(({ o, date }) =>
    q
      ? [o.title, o.data.category, date, dateName(date), money(spent(o))]
          .join(" ")
          .toLocaleLowerCase()
          .includes(q)
      : monthKey(date) === month,
  );
  const count = rows.length,
    first =
      Math.min(page, Math.max(0, Math.ceil(count / pageSize) - 1)) * pageSize;
  return (
    <>
      <div className="buyTools">
        {q ? (
          <span>All months</span>
        ) : (
          <Dropdown
            label="Month"
            value={month}
            options={months.map((value) => ({
              value,
              label: monthLabel(value),
            }))}
            onChange={(m) => {
              to(0);
              setMonth(m);
            }}
          />
        )}
        <SearchBox
          label="Search all months"
          placeholder="Search all months"
          value={query}
          set={(v) => {
            search(v);
            to(0);
          }}
        />
      </div>
      <div className="flex">
        <small className="grow">
          {count > pageSize
            ? first + 1 + "–" + Math.min(first + pageSize, count) + " of "
            : ""}
          {count} completed
        </small>
        {count > pageSize && (
          <>
            <button
              aria-label="Previous page"
              disabled={!first}
              onClick={() => to(first / pageSize - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Next page"
              disabled={first + pageSize >= count}
              onClick={() => to(first / pageSize + 1)}
            >
              <ChevronRight />
            </button>
          </>
        )}
      </div>
      {!count && (
        <p className="buyEmpty">
          {q
            ? "No completed purchases match your search."
            : "Completed orders will appear here."}
        </p>
      )}
      {rows.slice(first, first + pageSize).map(({ o, date }, i) => (
        <div key={o.id}>
          {(!i || date !== rows[first + i - 1].date) && (
            <h3 className="buyDay">{dateName(date)}</h3>
          )}
          <button
            className="buySaved"
            data-record={o.id}
            aria-pressed={o.id === active}
            onClick={() => open(o)}
          >
            <span className="buyArt">{productIcon(o)}</span>
            <span className="grow">
              {o.title}
              <small>
                {o.data.category} · {o.data.quantity} unit
                {o.data.quantity === 1 ? "" : "s"}
              </small>
            </span>
            <b>{money(spent(o))}</b>
            <ChevronRight />
          </button>
        </div>
      ))}
    </>
  );
}

export function BuyingList({
  items,
  today,
  put,
  remove,
  guard,
  help,
  menuButton,
  orderId,
  openSpending,
}: Props) {
  const target = items.find((x): x is Order => isOrder(x) && x.id === orderId);
  const { monthKey, taskDate, weekOffset } = useCalendar();
  const [selection, select] = useState<Selection | undefined>(
      target && { order: target },
    ),
    [history, setHistory] = useState(!!target && !remaining(target)),
    [month, setMonth] = useMonth(({ monthKey }) =>
      target && !remaining(target)
        ? monthKey(lastDay(target))
        : monthKey(today),
    );
  const [title, setTitle] = useState(""),
    [adding, setAdding] = useState(false),
    [notice, setNotice] = useState<{ text: string; undo: () => void }>();
  const field = useRef<HTMLInputElement>(null),
    buying = useRef(new Set<number>());
  const [locked, setLocked] = useState<number[]>([]);
  const paneRef = useRef<HTMLElement>(null);
  const orders = useMemo(() => items.filter(isOrder), [items]);
  const prefs = preference(items, today);
  const categories = categoriesOf(prefs.data.expenseCategories);
  const names = [
    ...new Set([
      ...categories.map((c) => c.name),
      ...orders.map((o) => o.data.category),
    ]),
  ];
  const tokens = extractCategory(title, names);
  const menu = useTokenMenu({
    title,
    set: setTitle,
    field,
    lists: names,
    list: tokens.list ?? "",
    options: names.map((name) => ({
      label: name,
      value: name,
      icon: <span aria-hidden="true">{categoryIcon(categories, name)}</span>,
    })),
    label: "Categories",
  });
  const selected = selection?.order;
  const current = selected?.id
    ? (orders.find((x) => x.id === selected.id) ?? selected)
    : selected;
  const [hidden, hide] = useStoredList("tempo-buying-categories", names);
  const [priorityPick, pickPriority] = useStoredList(
    "tempo-buying-priority",
    priorities.map((p) => p.value),
  );
  const [duePick, pickDue] = useStoredList(
    "tempo-buying-due",
    dues.map((d) => d.value),
  );
  const picked = names.filter((n) => !hidden.includes(n));
  const priority = priorityPick[0] ?? "",
    due = duePick[0] ?? "";
  const weekEnd = shift(today, 6 - weekOffset(today));
  const kept = (o: Order) =>
    (!priority || String(o.data.priority) === priority) &&
    (!due ||
      (due === "overdue"
        ? !!o.data.due && o.data.due < today
        : due === "week"
          ? !!o.data.due && o.data.due >= today && o.data.due <= weekEnd
          : !o.data.due));
  const pass = (o: Order) => picked.includes(o.data.category) && kept(o);
  const open_ = orders.filter(remaining);
  const pending = open_.filter(pass);
  const complete = orders.filter((o) => !remaining(o) && pass(o));
  const summary = [
    pickSummary(picked, names.length, "categories"),
    priorities.find((p) => p.value === priority)?.label,
    dues.find((d) => d.value === due)?.label,
  ]
    .filter(Boolean)
    .join(" · ");
  function leave(next: Proceed) {
    if (guard.current) guard.current(next);
    else next();
  }
  function close() {
    select(undefined);
  }
  function open(order: Order, paymentIndex?: number) {
    leave(() => {
      clearPaneGhosts();
      select({ order, paymentIndex });
      if (remaining(order)) return;
      setHistory(true);
      setMonth(monthKey(lastDay(order)));
    });
  }
  function announce(text: string, undo: () => void) {
    const toast = { text, undo };
    setNotice(toast);
    window.setTimeout(
      () => setNotice((n) => (n === toast ? undefined : n)),
      10000,
    );
  }
  async function addOneMore(order: Order) {
    const grown: Order = {
      ...order,
      data: { ...order.data, quantity: order.data.quantity + 1 },
    };
    const next = await put(grown, true);
    announce(
      "Added 1 more to " + order.title,
      () =>
        void put({ ...next, data: order.data }, true).catch((e) =>
          help(String(e), true),
        ),
    );
  }
  async function addItem() {
    const name = tokens.title;
    if (!name || adding) return;
    setAdding(true);
    const match = catalog(orders).find(
      (r) =>
        r.order.title.trim().toLocaleLowerCase() === name.toLocaleLowerCase(),
    );
    const same = match
      ? orders.find(
          (o) =>
            remaining(o) && o.data.productId === match.order.data.productId,
        )
      : undefined;
    if (same && selection?.order.id === same.id) {
      setAdding(false);
      leave((saved) => {
        close();
        setTitle("");
        void addOneMore(
          saved && saved.id === same.id && isOrder(saved) ? saved : same,
        ).catch((e) => help(String(e), true));
      });
      return;
    }
    try {
      if (same) await addOneMore(same);
      else {
        const { id: _, ...draft } = newOrder(today, name, tokens.list, match);
        await put(draft);
      }
      setTitle("");
    } catch (e) {
      help(String(e), true);
    } finally {
      setAdding(false);
      requestAnimationFrame(() => field.current?.focus());
    }
  }
  function buyOne(o: Order) {
    if (o.data.estimate === undefined) return open(o, -1);
    leave(async (saved) => {
      if (buying.current.has(o.id)) return;
      buying.current.add(o.id);
      setLocked([...buying.current]);
      close();
      const base = saved && saved.id === o.id && isOrder(saved) ? saved : o;
      const unit = base.data.estimate ?? 0;
      try {
        const bought: Order = {
          ...base,
          data: {
            ...base.data,
            payments: [...base.data.payments, { date: today, qty: 1, unit }],
          },
        };
        const next = await put(bought, true);
        announce(
          "Bought 1 × " + o.title + " · " + money(unit),
          () =>
            void put({ ...next, data: base.data }, true).catch((e) =>
              help(String(e), true),
            ),
        );
      } catch (e) {
        help(String(e), true);
      } finally {
        buying.current.delete(o.id);
        setLocked([...buying.current]);
      }
    });
  }
  async function save(order: Order) {
    const result = await put(
      order.id
        ? order
        : {
            title: order.title,
            date: order.date,
            data: order.data,
            kind: "purchase",
          },
      !!order.id,
    );
    if (!isOrder(result)) throw Error("Unexpected purchase response");
    if (!order.id) {
      select({ order: result });
    }
    const done = !remaining(result);
    if (done) {
      setMonth(monthKey(lastDay(result)));
      setHistory(true);
    }
    return result;
  }
  function row(o: Order) {
    const d = o.data;
    return (
      <div
        className={"taskRow" + (current?.id === o.id ? " buySelected" : "")}
        key={o.id}
        data-record={o.id}
        data-level={d.priority}
      >
        <input
          type="checkbox"
          aria-label={"Buy one " + o.title}
          checked={false}
          disabled={locked.includes(o.id)}
          onChange={() => buyOne(o)}
        />
        <button className="taskName" onClick={() => open(o)}>
          <span dir="auto">{o.title}</span>
          <span className="meta">
            <span aria-hidden="true">
              {categoryIcon(categories, d.category)}
            </span>
            {d.category}
            {d.quantity > 1 &&
              " · " + remaining(o) + " of " + d.quantity + " left"}
          </span>
        </button>
        <span className="buyEnd">
          {d.due && (
            <span
              className={
                d.due < today ? "red" : d.due === today ? "dueToday" : ""
              }
            >
              {taskDate(d.due, today)}
            </span>
          )}
          {!!d.priority && <PriorityFlag level={d.priority} />}
        </span>
      </div>
    );
  }
  const sorted = [...pending].sort(
    (a, b) =>
      (a.data.due || "z").localeCompare(b.data.due || "z") ||
      b.data.priority - a.data.priority,
  );
  return (
    <div className={"buyPage" + (selection ? " hasOrder" : "")}>
      <section className="buyMain">
        <div className="buyHeader">
          {menuButton}
          <h1 className="grow">Buying list</h1>
          <FilterMenu label="Filter buying list" summary={summary}>
            <FilterSection
              title="Categories"
              options={names.map((name) => ({
                value: name,
                label: name,
                icon: categoryIcon(categories, name),
                count: orders.filter((o) => kept(o) && o.data.category === name)
                  .length,
              }))}
              picked={picked}
              change={(next) => hide(names.filter((n) => !next.includes(n)))}
            />
            <FilterChoice
              title="Priority"
              options={priorities}
              value={priority}
              change={(v) => pickPriority(v ? [v] : [])}
            />
            <FilterChoice
              title="Due"
              options={dues}
              value={due}
              change={(v) => pickDue(v ? [v] : [])}
            />
          </FilterMenu>
        </div>
        <div className="addLine">
          <CaptureField
            value={title}
            set={setTitle}
            submit={addItem}
            label="Add an item"
            placeholder="Add an item"
            buttonLabel="Add item from text"
            details={{
              label: "Add item",
              open: () => open(newOrder(today, "")),
            }}
            disabled={adding}
            inputRef={field}
            inputProps={menu.inputProps}
            onKeyDown={menu.onKeyDown}
          >
            {menu.menu}
          </CaptureField>
        </div>
        <h2 className="buyGroup">
          <span>To buy · {open_.length}</span>
          {sorted.length > 1 && <small>due date, then priority</small>}
        </h2>
        {sorted.map(row)}
        {!sorted.length && (
          <p className="buyEmpty">
            {open_.length
              ? "No items match this filter."
              : "Nothing left to buy."}{" "}
            {summary && (
              <button
                className="ghost"
                onClick={() => {
                  hide([]);
                  pickPriority([]);
                  pickDue([]);
                }}
              >
                Reset filter
              </button>
            )}
          </p>
        )}
        <h2 className="buyGroup">
          <button aria-expanded={history} onClick={() => setHistory(!history)}>
            <ChevronDown />
            Purchased · {complete.length}
          </button>
        </h2>
        <div hidden={!history}>
          <Archive
            orders={complete}
            month={month}
            setMonth={setMonth}
            open={open}
            active={current?.id}
            today={today}
          />
        </div>
      </section>
      {notice && (
        <Alert dismiss={() => setNotice(undefined)}>
          {notice.text}{" "}
          <button
            type="button"
            className="mint"
            onClick={() => {
              notice.undo();
              setNotice(undefined);
            }}
          >
            Undo
          </button>
        </Alert>
      )}
      {selection && current && (
        <section
          className="buyPane"
          aria-label="Buying list inspector"
          ref={paneRef}
        >
          <OrderPane
            key={
              current.id +
              ":" +
              current.data.productId +
              ":" +
              selection.paymentIndex
            }
            order={current}
            today={today}
            categories={categories}
            save={save}
            remove={async (o) => {
              await remove(o);
              close();
            }}
            close={() => {
              const row = document.querySelector<HTMLElement>(
                '[data-record="' + current.id + '"]',
              );
              closePane(
                paneRef.current,
                close,
                row?.querySelector<HTMLElement>(".taskName") ?? row,
              );
            }}
            paymentIndex={selection.paymentIndex}
            seeSpending={
              openSpending &&
              (() => openSpending(productKey(current.data.productId)))
            }
            guard={guard}
            hasHistory={orders.some(
              (o) =>
                o.id !== current.id &&
                o.data.productId === current.data.productId,
            )}
          />
        </section>
      )}
    </div>
  );
}

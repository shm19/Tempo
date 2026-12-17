import { useMemo, useState, type ReactNode } from "react";
import {
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Plus,
  ReceiptText,
  ShoppingBag,
  Tag,
  Wallet,
  X,
} from "lucide-react";
import { type Draft, type Item } from "./model";
import { preference } from "./Personal";
import { Dropdown } from "./Dropdown";
import { useCalendar, useMonth } from "./CalendarContext";
import { DateTimePicker } from "./DateTimePicker";
import { Priority } from "./Priority";
import { SegmentedControl } from "./SegmentedControl";
import type { Proceed, SaveGuard } from "./Autosave";
import { SearchBox } from "./SearchBox";
import { NewCategoryForm } from "./NewCategoryForm";
import { useSettingsWrite } from "./useSettingsWrite";
import { categoriesOf, categoryIcon } from "./expenseData";
import { OrderPane } from "./OrderPane";
import { PurchaseInsights } from "./PurchaseInsights";
import {
  catalog,
  bought,
  isOrder,
  lastDay,
  money,
  newOrder,
  outstanding,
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
};
type Selection = { order: Order; paymentIndex?: number } | { target?: string };
const options = (values: string[]) =>
  values.map((value) => ({ value, label: value }));
const compare = (a: string, b: string) => a.localeCompare(b);
const pageSize = 20;

function ChooseItem({
  orders,
  close,
  start,
  today,
  target,
}: {
  orders: Order[];
  close: () => void;
  start: (o: Order) => void;
  today: string;
  target?: string;
}) {
  const [name, set] = useState("");
  const saved = useMemo(() => catalog(orders), [orders]);
  const matches = saved.filter(({ order: o }) =>
    (o.title + " " + o.data.category)
      .toLocaleLowerCase()
      .includes(name.trim().toLocaleLowerCase()),
  );
  const create = (r?: (typeof saved)[number]) =>
    start(newOrder(today, name.trim(), target, r));
  return (
    <div className="buyChooser">
      <div className="flex">
        <ShoppingBag />
        <h2 className="grow">Add item</h2>
        <button onClick={close} aria-label="Close details">
          <X />
        </button>
      </div>
      <SearchBox
        autoFocus
        label="Find or create item"
        placeholder="Search or create an item"
        value={name}
        set={set}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing || !name.trim())
            return;
          create(
            matches.find(
              ({ order: o }) =>
                o.title.trim().toLocaleLowerCase() ===
                name.trim().toLocaleLowerCase(),
            ),
          );
        }}
      />
      {matches.length > 0 && <small>Saved items</small>}
      <div className="buyMatches">
        {matches.map((r) => (
          <button
            key={r.order.data.productId}
            className="buySaved"
            onClick={() => create(r)}
          >
            <span className="buyArt">{productIcon(r.order)}</span>
            <span className="grow">
              {r.order.title}
              <small>
                {r.order.data.category} ·{" "}
                {r.count
                  ? r.count + " purchase" + (r.count === 1 ? "" : "s")
                  : "Planned"}
              </small>
            </span>
            {r.latest && (
              <span>
                {money(r.latest.unit)}
                <small>Last paid</small>
              </span>
            )}
            <ChevronRight />
          </button>
        ))}
      </div>
      <button className="mint" onClick={() => create()}>
        <Plus />
        {name.trim()
          ? "Create “" + name.trim() + "” as a new item"
          : "Create new item"}
      </button>
    </div>
  );
}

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
}: Props) {
  const target = items.find((x): x is Order => isOrder(x) && x.id === orderId);
  const { monthKey } = useCalendar();
  const [selection, select] = useState<Selection | undefined>(
      target && { order: target },
    ),
    [history, setHistory] = useState(!!target && !remaining(target)),
    [month, setMonth] = useMonth(({ monthKey }) =>
      target && !remaining(target)
        ? monthKey(lastDay(target))
        : monthKey(today),
    );
  const [sort, sortBy] = useState("By category"),
    [fold, setFold] = useState<string[]>([]),
    [category, nameCategory] = useState<string>(),
    [busy, setBusy] = useState(false);
  const [view, show] = useState<{ product?: string }>();
  const orders = useMemo(() => items.filter(isOrder), [items]);
  const prefs = preference(items, today);
  const settings = useSettingsWrite(prefs, put, help);
  const categories = categoriesOf(prefs.data.expenseCategories);
  const names = [
    ...new Set([
      ...categories.map((c) => c.name),
      ...orders.map((o) => o.data.category),
    ]),
  ];
  const selected =
    selection && "order" in selection ? selection.order : undefined;
  const current = selected?.id
    ? (orders.find((x) => x.id === selected.id) ?? selected)
    : selected;
  const pending = orders.filter(remaining);
  const complete = orders.filter((o) => !remaining(o));
  function leave(next: Proceed) {
    if (guard.current) guard.current(next);
    else next();
  }
  function close() {
    select(undefined);
  }
  function open(order: Order, paymentIndex?: number) {
    leave(() => {
      show(undefined);
      select({ order, paymentIndex });
      setHistory(!remaining(order));
      if (!remaining(order)) setMonth(monthKey(lastDay(order)));
    });
  }
  function create(target?: string) {
    leave(() => select({ target }));
  }
  async function addCategory(raw: string) {
    const name = raw.trim();
    if (
      !name ||
      names.some((g) => g.toLocaleLowerCase() === name.toLocaleLowerCase())
    )
      throw Error("Choose a new category name.");
    const saved = await settings.write((data) => ({
      expenseCategories: [...categoriesOf(data.expenseCategories), { name }],
    }));
    if (saved) help("Category created");
    return saved;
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
      setFold((f) => f.filter((g) => g !== result.data.category));
    }
    const done = !remaining(result);
    if (done) setMonth(monthKey(lastDay(result)));
    setHistory(done);
    return result;
  }
  function quick(o: Order, patch: Partial<Order["data"]>) {
    leave((saved) => {
      close();
      const base = saved && saved.id === o.id && isOrder(saved) ? saved : o;
      void put({ ...base, data: { ...base.data, ...patch } }).catch((e) =>
        help(String(e), true),
      );
    });
  }
  if (view)
    return (
      <div className="buyInsights">
        <div className="flex">{menuButton}</div>
        <PurchaseInsights
          orders={orders}
          today={today}
          initialProduct={view.product}
          open={open}
          back={() => show(undefined)}
        />
      </div>
    );
  const sum = (a: Order[]) => a.reduce((n, o) => n + outstanding(o), 0);
  const monthly = orders.reduce(
    (n, o) =>
      n +
      o.data.payments.reduce(
        (s, h) =>
          monthKey(h.date) === monthKey(today) ? s + h.qty * h.unit : s,
        0,
      ),
    0,
  );
  function row(o: Order) {
    const d = o.data;
    return (
      <div
        className={"buyRow" + (current?.id === o.id ? " buySelected" : "")}
        key={o.id}
        data-record={o.id}
      >
        <button
          className="buyLog"
          aria-label={"Add purchase for " + o.title}
          onClick={() => open(o, -1)}
        >
          <Plus />
        </button>
        <button className="buyName" onClick={() => open(o)}>
          <span className="buyArt">{productIcon(o)}</span>
          <span>
            {o.title}
            <small>
              {d.quantity > 1
                ? bought(o) + " / " + d.quantity + " bought"
                : sort !== "By category"
                  ? d.category
                  : d.body
                    ? "Notes"
                    : ""}
            </small>
          </span>
        </button>
        <div className={"buyDue" + (d.due && d.due < today ? " late" : "")}>
          <DateTimePicker
            label={"Due date for " + o.title}
            kind="date"
            value={d.due ?? ""}
            clearable
            onChange={(due) => quick(o, { due })}
          />
        </div>
        <Priority
          small
          value={d.priority}
          change={(priority) => quick(o, { priority })}
        />
        <button className="buyCost" onClick={() => open(o)}>
          {d.estimate === undefined ? "Add price" : money(outstanding(o))}
        </button>
      </div>
    );
  }
  const sorted = [...pending].sort((a, b) =>
    sort === "Due date"
      ? compare(a.data.due || "z", b.data.due || "z")
      : sort === "Priority"
        ? b.data.priority - a.data.priority
        : outstanding(b) - outstanding(a),
  );
  return (
    <div className={"buyPage" + (selection ? " hasOrder" : "")}>
      <section className="buyMain">
        <div className="buyHeader">
          {menuButton}
          <ShoppingBag />
          <h1 className="grow">Buying list</h1>
          <button
            aria-label="Purchase insights"
            onClick={() =>
              leave(() => {
                close();
                show({});
              })
            }
          >
            <ChartNoAxesCombined />
            <span>Insights</span>
          </button>
          <button className="primary" onClick={() => create()}>
            <Plus />
            Add item
          </button>
        </div>
        <div className="buyCards">
          <div>
            <small>
              <Wallet />
              Est. remaining
            </small>
            <strong>{money(sum(pending))}</strong>
          </div>
          <div>
            <small>
              <ReceiptText />
              Spent this month
            </small>
            <strong>{money(monthly)}</strong>
          </div>
          <div>
            <small>
              <Tag />
              Unpriced items
            </small>
            <strong>
              {pending.filter((o) => o.data.estimate === undefined).length}
            </strong>
          </div>
        </div>
        <div className="buyTools">
          <SegmentedControl
            label="Buying list status"
            value={history ? "past" : "next"}
            options={[
              { value: "next", label: "To buy · " + pending.length },
              { value: "past", label: "Purchased" },
            ]}
            onChange={(v) =>
              leave(() => {
                close();
                setHistory(v === "past");
                setMonth(monthKey(today));
              })
            }
          />
          {!history && (
            <Dropdown
              label="Organize list"
              value={sort}
              options={options([
                "By category",
                "Due date",
                "Priority",
                "Highest total",
              ])}
              onChange={sortBy}
            />
          )}
        </div>
        {history ? (
          <Archive
            orders={complete}
            month={month}
            setMonth={setMonth}
            open={open}
            active={current?.id}
            today={today}
          />
        ) : (
          <>
            <div className="buyRow buyLabels">
              <span />
              <span>Item</span>
              <span>Due date</span>
              <span>Priority</span>
              <span>Remaining</span>
            </div>
            {sort === "By category"
              ? names.map((g) => {
                  const rows = pending.filter((o) => o.data.category === g);
                  if (!rows.length) return null;
                  const folded = fold.includes(g);
                  return (
                    <section key={g}>
                      <div className="buyGroup">
                        <button
                          aria-expanded={!folded}
                          onClick={() =>
                            setFold(
                              folded
                                ? fold.filter((v) => v !== g)
                                : [...fold, g],
                            )
                          }
                        >
                          {folded ? <ChevronRight /> : <ChevronDown />}
                          <span aria-hidden="true">
                            {categoryIcon(categories, g)}
                          </span>
                          {g}
                          <small>{rows.length}</small>
                        </button>
                        <span className="grow" />
                        <small>{sum(rows) ? money(sum(rows)) : ""}</small>
                        <button
                          aria-label={"Add to " + g}
                          onClick={() => create(g)}
                        >
                          <Plus />
                        </button>
                      </div>
                      {!folded && rows.map(row)}
                    </section>
                  );
                })
              : sorted.map(row)}
            {!pending.length && (
              <p className="buyEmpty">
                Add an item to plan your next purchase.
              </p>
            )}
            {sort === "By category" &&
              (category === undefined ? (
                <button onClick={() => nameCategory("")}>
                  <Plus />
                  New category
                </button>
              ) : (
                <NewCategoryForm
                  className="flex"
                  value={category}
                  set={nameCategory}
                  busy={busy}
                  cancel={() => nameCategory(undefined)}
                  submit={async () => {
                    setBusy(true);
                    try {
                      if (await addCategory(category)) nameCategory(undefined);
                    } catch (e) {
                      help(String(e), true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              ))}
          </>
        )}
      </section>
      {selection && (
        <section className="buyPane" aria-label="Buying list inspector">
          {"order" in selection && current ? (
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
              close={close}
              insights={() => {
                close();
                show({ product: current.data.productId });
              }}
              paymentIndex={selection.paymentIndex}
              addCategory={addCategory}
              guard={guard}
              hasHistory={orders.some(
                (o) =>
                  o.id !== current.id &&
                  o.data.productId === current.data.productId,
              )}
              change={() => create()}
            />
          ) : (
            <ChooseItem
              orders={orders}
              today={today}
              target={"target" in selection ? selection.target : undefined}
              close={close}
              start={(order) => select({ order })}
            />
          )}
        </section>
      )}
    </div>
  );
}

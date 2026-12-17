import { useId, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { Counter } from "./Counter";
import { Dropdown } from "./Dropdown";
import { SegmentedControl } from "./SegmentedControl";
import { shift } from "./model";
import { useCalendar } from "./CalendarContext";
import {
  money,
  outstanding,
  productIcon,
  remaining,
  type Order,
  type Payment,
} from "./purchases";
import { SearchBox } from "./SearchBox";
import "./PurchaseInsights.css";

type Entry = Payment & { order: Order; index: number; cost: number };
type Props = {
  orders: Order[];
  today: string;
  initialProduct?: string;
  back: () => void;
  open: (order: Order, index?: number) => void;
};
type Data = { rows: Entry[]; categories: string[]; open: Props["open"] };
const tabs = ["Weekly", "By item", "All purchases"].map((value) => ({
  value,
  label: value,
}));
function useDates() {
  const { displayDate, monthKey } = useCalendar();
  return {
    displayDate,
    monthKey,
    short: (date: string) =>
      displayDate(date, { month: "short", day: "numeric" }),
    full: (date: string) =>
      displayDate(date, { month: "short", day: "numeric", year: "numeric" }),
  };
}
const sum = (rows: Entry[], field: "qty" | "cost" = "cost") =>
  rows.reduce((total, r) => total + r[field], 0);
const count = (n: number, word = "purchase") =>
  n + " " + word + (n === 1 ? "" : "s");
const normalize = (text: string) =>
  text.toLocaleLowerCase().replaceAll(",", "").trim();
const key = (row: Entry) => row.order.id + "-" + row.index;

export function PurchaseInsights({
  orders,
  today,
  initialProduct,
  back,
  open,
}: Props) {
  const [tab, setTab] = useState(initialProduct ? "By item" : "Weekly");
  const rows = useMemo(
    () =>
      orders
        .flatMap((order) =>
          order.data.payments.map((p, index) => ({
            ...p,
            index,
            order,
            cost: p.qty * p.unit,
          })),
        )
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            a.order.id - b.order.id ||
            a.index - b.index,
        ),
    [orders],
  );
  const categories = [...new Set(orders.map((o) => o.data.category))].sort();
  return (
    <div className="pl purchaseInsights">
      <div className="pi-crumb">
        <button onClick={back}>
          <ShoppingBag />
          Buying list
        </button>
        <ChevronRight />
        Insights
      </div>
      <div className="pl-tools">
        <h1>Purchase insights</h1>
        <SegmentedControl
          label="Purchase insights"
          options={tabs}
          value={tab}
          onChange={setTab}
        />
      </div>
      {tab === "Weekly" ? (
        <Weekly {...{ orders, rows, today, categories, open }} />
      ) : tab === "By item" ? (
        <ByItem {...{ initialProduct, rows, open }} />
      ) : (
        <AllPurchases {...{ rows, categories, open }} />
      )}
    </div>
  );
}

function Weekly({
  orders,
  rows,
  today,
  categories,
  open,
}: Data & Pick<Props, "orders" | "today">) {
  const { short, full, displayDate } = useDates();
  const [week, setWeek] = useState(0),
    [filter, setFilter] = useState(""),
    [selected, select] = useState("");
  const dates = Array.from({ length: 7 }, (_, i) =>
    shift(today, i - 6 - week * 7),
  );
  const move = (next: number) => {
    setWeek(next);
    select("");
  };
  const choose = (category: string) => {
    setFilter(category === filter ? "" : category);
    select("");
  };
  const all = rows.filter((r) => dates.includes(r.date));
  const matches = (o: Order) => !filter || o.data.category === filter;
  const visible = all.filter((r) => matches(r.order));
  const totals = dates.map((d) => sum(visible.filter((r) => r.date === d)));
  const peak = Math.max(1, ...totals);
  const pending = orders.filter((o) => matches(o) && remaining(o) > 0);
  const unknown = pending.filter((o) => o.data.estimate == null).length;
  const estimate = pending.reduce((s, o) => s + outstanding(o), 0);
  const categoryTotals = new Map<string, number>();
  for (const r of all)
    categoryTotals.set(
      r.order.data.category,
      (categoryTotals.get(r.order.data.category) ?? 0) + r.cost,
    );
  const subtotal = (category: string) => categoryTotals.get(category) ?? 0;
  const total = sum(all);
  const history = visible
    .filter((r) => !selected || r.date === selected)
    .reverse();
  return (
    <>
      <div
        className="pl-line"
        role="group"
        aria-label="Filter purchases by category"
      >
        {["", ...categories].map((g) => (
          <button key={g} aria-pressed={filter === g} onClick={() => choose(g)}>
            {g || "All categories"}
          </button>
        ))}
      </div>
      <div className="pi-week">
        <section className="pi-card">
          <div className="pi-between">
            <h3>{week ? "Weekly spending" : "Last 7 days"}</h3>
            <div className="pi-arrows">
              <button aria-label="Previous week" onClick={() => move(week + 1)}>
                <ChevronLeft />
              </button>
              <small>
                {short(dates[0])} – {short(dates[6])}
              </small>
              <button
                aria-label="Next week"
                disabled={!week}
                onClick={() => move(week - 1)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
          <strong className="pi-total">
            <Counter value={sum(visible)} format={money} />
          </strong>
          <small>
            {count(visible.length)} · {filter || "All categories"}
          </small>
          <div className="pi-bars">
            {dates.map((d, i) => (
              <button
                key={d}
                aria-pressed={selected === d}
                aria-label={
                  "Show purchases for " +
                  full(d) +
                  ", spent " +
                  money(totals[i])
                }
                title={full(d) + " · " + money(totals[i])}
                onClick={() => select(d === selected ? "" : d)}
              >
                <span>
                  {totals[i] >= 1000000
                    ? new Intl.NumberFormat("en-US", {
                        notation: "compact",
                        maximumFractionDigits: 1,
                      }).format(totals[i] / 100)
                    : money(totals[i])}
                </span>
                <i
                  style={{
                    height: totals[i]
                      ? Math.max(5, (106 * totals[i]) / peak)
                      : 2,
                    background: totals[i] ? "var(--mint)" : "var(--line)",
                  }}
                />
                {d === today ? "Today" : displayDate(d, { weekday: "short" })}
              </button>
            ))}
          </div>
        </section>
        <div className="pi-side">
          <section className="pi-card">
            <div className="pi-between">
              <h3>Spent by category</h3>
              <small>All categories · 7 days</small>
            </div>
            {!categories.length && <small>No purchases yet</small>}
            {[...categories]
              .sort((a, b) => subtotal(b) - subtotal(a))
              .map((g) => (
                <button
                  className="pi-group"
                  key={g}
                  aria-pressed={filter === g}
                  onClick={() => choose(g)}
                >
                  <span className="pi-between">
                    <span>{g}</span>
                    {money(subtotal(g))}
                  </span>
                  <i>
                    <i
                      style={{
                        width: (100 * subtotal(g)) / (total || 1) + "%",
                      }}
                    />
                  </i>
                </button>
              ))}
          </section>
          <div className="pi-card">
            <small>Still to buy · Estimate</small>
            <strong>
              {unknown && unknown === pending.length ? (
                "—"
              ) : (
                <Counter value={estimate} format={money} />
              )}
            </strong>
            <small>
              {unknown
                ? count(unknown, "unpriced item") + " excluded"
                : "Based on remaining quantities"}
            </small>
          </div>
        </div>
      </div>
      <section>
        <div className="pi-between">
          <h3>
            {selected ? "Purchases · " + short(selected) : "Recent purchases"}
          </h3>
          {selected ? (
            <button className="mint" onClick={() => select("")}>
              All 7 days <X />
            </button>
          ) : (
            <small>7 days</small>
          )}
        </div>
        {history.map((r) => (
          <button
            className="pi-recent"
            key={key(r)}
            onClick={() => open(r.order, r.index)}
          >
            <span className="pi-icon">{productIcon(r.order)}</span>
            <span>
              {r.order.title}
              <small>
                {short(r.date)} · {r.order.data.category}
              </small>
            </span>
            <span>
              {money(r.cost)}
              <small>
                {r.qty} × {money(r.unit)}
              </small>
            </span>
          </button>
        ))}
        {!history.length && <p>No purchases recorded for this period.</p>}
      </section>
    </>
  );
}

function DateOrder({
  newest,
  toggle,
}: {
  newest: boolean;
  toggle: () => void;
}) {
  return (
    <button onClick={toggle}>
      {newest ? <ArrowDown /> : <ArrowUp />}
      {newest ? "Newest first" : "Oldest first"}
    </button>
  );
}
function Metrics({
  values,
}: {
  values: [string, number, ((n: number) => string)?][];
}) {
  return (
    <div className="pi-metrics">
      {values.map(([label, value, format = money]) => (
        <div className="pi-card" key={label}>
          <small>{label}</small>
          <strong>
            <Counter value={value} format={format} />
          </strong>
        </div>
      ))}
    </div>
  );
}
function History({
  rows,
  open,
  showItem = false,
  newest,
}: Pick<Data, "rows" | "open"> & { showItem?: boolean; newest: boolean }) {
  const { full } = useDates();
  const [limit, setLimit] = useState(50);
  const records = newest ? rows.slice(-limit).reverse() : rows.slice(0, limit);
  return (
    <div className={showItem ? "pi-full" : ""}>
      <div className="pi-row pi-header">
        {showItem && <span>Item</span>}
        <span>Date</span>
        <span>Qty</span>
        <span>Unit price</span>
        <span>Total</span>
      </div>
      {records.map((r) => (
        <button
          key={key(r)}
          className="pi-row"
          title="View or edit this purchase"
          onClick={() => open(r.order, r.index)}
        >
          {showItem && (
            <span className="pi-item">
              <span className="pi-icon">{productIcon(r.order)}</span>
              <span>
                {r.order.title}
                <small>{r.order.data.category}</small>
                <small className="pi-mobile">{full(r.date)}</small>
              </span>
            </span>
          )}
          <span>{full(r.date)}</span>
          <span>{r.qty}</span>
          <span>{money(r.unit)}</span>
          <b>{money(r.cost)}</b>
          <ChevronRight />
        </button>
      ))}
      {rows.length > limit && (
        <button className="mint" onClick={() => setLimit(limit + 50)}>
          Show more purchases
        </button>
      )}
    </div>
  );
}
function AllPurchases({ rows, categories, open }: Data) {
  const { full } = useDates();
  const [query, set] = useState(""),
    [category, setCategory] = useState(""),
    [newest, sort] = useState(true);
  const terms = normalize(query).split(/\s+/);
  const filtered = rows.filter((r) => {
    if (category && r.order.data.category !== category) return false;
    if (!query) return true;
    const text = normalize(
      [
        r.order.title,
        r.order.data.category,
        r.date,
        full(r.date),
        money(r.unit),
        money(r.cost),
      ].join(" "),
    );
    return terms.every((t) => text.includes(t));
  });
  return (
    <>
      <div className="pl-line pi-finder">
        <SearchBox value={query} set={set} label="Search item, date or price" />
        <Dropdown
          label="Filter by category"
          compact
          value={category}
          options={["", ...categories].map((value) => ({
            value,
            label: value || "All categories",
          }))}
          onChange={setCategory}
        />
        <DateOrder newest={newest} toggle={() => sort(!newest)} />
      </div>
      {filtered.length ? (
        <>
          <Metrics
            values={[
              ["Total spent", sum(filtered)],
              ["Purchases", filtered.length, String],
              ["Units bought", sum(filtered, "qty"), String],
            ]}
          />
          <History showItem rows={filtered} open={open} newest={newest} />
        </>
      ) : (
        <p>
          {rows.length
            ? "No purchases match your search."
            : "No purchases yet."}
        </p>
      )}
    </>
  );
}

function ByItem({
  rows,
  open,
  initialProduct,
}: Pick<Data, "rows" | "open"> & Pick<Props, "initialProduct">) {
  const [query, set] = useState(""),
    [rank, sort] = useState("Most spent"),
    [selected, choose] = useState(initialProduct),
    [newest, orderByDate] = useState(true);
  const products = new Map<string, Entry[]>();
  for (const row of rows) {
    const id = row.order.data.productId;
    if (!products.has(id)) products.set(id, []);
    products.get(id)!.push(row);
  }
  const list = [...products]
    .map(([id, entries]) => {
      const last = entries.at(-1)!;
      return { id, entries, last, order: last.order, total: sum(entries) };
    })
    .filter((p) =>
      normalize(p.order.title + " " + p.order.data.category).includes(
        normalize(query),
      ),
    )
    .sort((a, b) =>
      rank === "Most spent"
        ? b.total - a.total
        : rank === "Most recent"
          ? b.last.date.localeCompare(a.last.date)
          : b.entries.length - a.entries.length,
    );
  const item = list.find((p) => p.id === selected) ?? list[0];
  const units = item && sum(item.entries, "qty");
  return (
    <div className="pi-split">
      <div className="pi-products">
        <SearchBox value={query} set={set} label="Search items" />
        <div className="pi-between">
          <small>{count(list.length, "item")} · All time</small>
          <Dropdown
            label="Sort items"
            compact
            options={["Most spent", "Most recent", "Most purchases"].map(
              (value) => ({ value, label: value }),
            )}
            value={rank}
            onChange={sort}
          />
        </div>
        <div className="pi-stack">
          {list.map((p) => (
            <button
              key={p.id}
              aria-pressed={p.id === item.id}
              onClick={() => {
                choose(p.id);
                orderByDate(true);
              }}
            >
              <span className="pi-icon">{productIcon(p.order)}</span>
              <span>
                {p.order.title}
                <small>{count(p.entries.length)}</small>
              </span>
              <b>{money(p.total)}</b>
            </button>
          ))}
        </div>
      </div>
      {item ? (
        <div className="pi-product">
          <div className="pi-identity">
            <span className="pi-icon">{productIcon(item.order)}</span>
            <div>
              <h2>{item.order.title}</h2>
              <small>
                {item.order.data.category} · {count(item.entries.length)} ·{" "}
                {count(units, "unit")}
              </small>
            </div>
            <button className="mint" onClick={() => open(item.order)}>
              View item
              <ArrowUpRight />
            </button>
          </div>
          <Metrics
            values={[
              ["Total spent", item.total],
              ["Latest price", item.last.unit],
              ["Avg. unit price", Math.round(item.total / units)],
            ]}
          />
          {item.entries.length >= 6 ? (
            <PriceTrend rows={item.entries} />
          ) : (
            <p>
              {count(6 - item.entries.length, "more purchase")} to see the unit
              price chart.
            </p>
          )}
          <div>
            <div className="pi-between">
              <h3>Purchase history</h3>
              <DateOrder newest={newest} toggle={() => orderByDate(!newest)} />
            </div>
            <History rows={item.entries} open={open} newest={newest} />
          </div>
        </div>
      ) : (
        <p>
          {rows.length
            ? "No purchases match your search."
            : "No purchases yet."}
        </p>
      )}
    </div>
  );
}
function PriceTrend({ rows }: { rows: Entry[] }) {
  const { short, full, monthKey } = useDates();
  const id = useId();
  const first = rows[0],
    last = rows.at(-1)!;
  const diff = last.unit - first.unit;
  const days = new Map<string, Entry[]>();
  let high = 0,
    low = Infinity;
  for (const row of rows) {
    high = Math.max(high, row.unit);
    low = Math.min(low, row.unit);
    if (!days.has(row.date)) days.set(row.date, []);
    days.get(row.date)!.push(row);
  }
  const pad = Math.max(1, (high - low) / 10, high === low ? high * 0.05 : 0);
  const bottom = Math.max(0, low - pad);
  const rough = (high + pad - bottom) / 4;
  const base = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(
    1,
    Math.round(
      [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((v) => v * base >= rough)! *
        base,
    ),
  );
  const min = Math.floor(bottom / step) * step,
    max = Math.ceil((high + pad) / step) * step;
  const ticks = Array.from(
    { length: Math.round((max - min) / step) + 1 },
    (_, i) => max - i * step,
  );
  const start = Date.parse(first.date),
    span = Date.parse(last.date) - start;
  const x = (d: string) => (span ? (100 * (Date.parse(d) - start)) / span : 50);
  const y = (amount: number) => (100 * (max - amount)) / (max - min);
  const points = rows.map((r) => x(r.date) + "," + y(r.unit)).join(" ");
  const dates = [...days.keys()];
  const n = Math.min(4, span / 86400000);
  const labels = Array.from({ length: n + 1 }, (_, i) =>
    shift(first.date, n ? Math.round((span * i) / n / 86400000) : 0),
  );
  return (
    <section className="pi-card">
      <div className="pi-between">
        <h3>Unit price over time</h3>
        <span
          className={
            "pi-delta " + (diff > 0 ? "pi-up" : diff < 0 ? "mint" : "")
          }
        >
          {diff > 0 ? <TrendingUp /> : diff < 0 ? <TrendingDown /> : null}
          {diff
            ? (diff > 0 ? "+" : "−") + money(Math.abs(diff))
            : "No change"}{" "}
          since first buy
        </span>
      </div>
      <div
        className="pi-chart"
        role="group"
        aria-label="Unit price by purchase date"
      >
        <div
          className="pi-plane"
          style={{ left: Math.max(40, money(max).length * 7 + 12) }}
        >
          {ticks.map((v) => (
            <span key={v} className="pi-rule" style={{ top: y(v) + "%" }}>
              <span>{money(v)}</span>
            </span>
          ))}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="var(--mint)" stopOpacity=".2" />
                <stop offset="1" stopColor="var(--mint)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {span > 0 && (
              <polygon
                fill={"url(#" + id + ")"}
                points={"0,100 " + points + " 100,100"}
              />
            )}
            <polyline
              points={points}
              stroke="var(--mint)"
              vectorEffect="non-scaling-stroke"
              strokeWidth="2"
              fill="none"
            />
          </svg>
          {labels.map((d, i) => (
            <span
              key={d}
              className={
                "pi-label" +
                (i > 0 && i < n ? " pi-inner" : "") +
                (i === n / 2 ? " pi-center" : "")
              }
              style={{
                left: x(d) + "%",
                transform: "translateX(-" + x(d) + "%)",
              }}
            >
              {monthKey(first.date).slice(0, 4) ===
              monthKey(last.date).slice(0, 4)
                ? short(d)
                : full(d)}
            </span>
          ))}
          {dates.map((d, i) => {
            const purchases = days.get(d)!;
            const at = x(d),
              left = i ? (x(dates[i - 1]) + at) / 2 : 0,
              right = i + 1 < dates.length ? (x(dates[i + 1]) + at) / 2 : 100;
            const pos = (100 * (at - left)) / (right - left) + "%";
            const lines = purchases.map(
              (r) => r.qty + " × " + money(r.unit) + " = " + money(r.cost),
            );
            return (
              <button
                type="button"
                className="pi-point"
                key={d}
                style={{ left: left + "%", width: right - left + "%" }}
                aria-label={full(d) + " · " + lines.join(", ")}
                onClick={(event) => event.currentTarget.focus()}
              >
                {purchases.map((r) => (
                  <span
                    key={key(r)}
                    className="pi-dot"
                    style={{ left: pos, top: y(r.unit) + "%" }}
                  />
                ))}
                <span
                  className="pi-tip"
                  style={{ left: pos, transform: "translateX(-" + at + "%)" }}
                >
                  <b>{full(d)}</b>
                  {lines.map((line, j) => (
                    <span key={j}>{line}</span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

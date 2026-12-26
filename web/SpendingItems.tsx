import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ExpenseCategory } from "./model";
import { shift } from "./model";
import { useCalendar } from "./CalendarContext";
import { SearchBox } from "./SearchBox";
import { SegmentedControl } from "./SegmentedControl";
import { UnitPrice } from "./UnitPrice";
import {
  GridLines,
  MonthBars,
  barHeight,
  count,
  niceScale,
} from "./SpendingParts";
import {
  categoryIcon,
  itemsIn,
  itemGroups,
  itemKey,
  priceEach,
  total,
  trend,
  weekDays,
  weeklySplit,
  type Row,
} from "./expenseData";
import { money } from "./purchases";

const colorOf = (names: string[], name: string) =>
  "var(--cat" + (Math.max(0, names.indexOf(name)) % 9) + ")";
const signed = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "");

export function Weekly({
  rows,
  categories,
  month,
  today,
  setMonth,
}: {
  rows: Row[];
  categories: ExpenseCategory[];
  month: string;
  today: string;
  setMonth: (month: string) => void;
}) {
  const cal = useCalendar();
  const lastWeek = (m: string) =>
    weekDays(m === cal.monthKey(today) ? today : cal.monthEnd(m), cal)[0];
  const [start, setStart] = useState(() => lastWeek(month));
  useEffect(() => {
    if (cal.monthKey(start) !== month) setStart(lastWeek(month));
  }, [month]);
  const days = weekDays(start, cal);
  const move = (by: number) => {
    const next = shift(start, by * 7);
    setStart(next);
    setMonth(cal.monthKey(next));
  };
  const current = days.includes(today);
  const split = weeklySplit(rows, days);
  const names = [
    ...new Set([
      ...categories.map((c) => c.name),
      ...rows.map((r) => r.category),
    ]),
  ];
  const week = rows.filter((r) => days.includes(r.date));
  const before = total(
    rows.filter((r) => weekDays(shift(days[0], -1), cal).includes(r.date)),
  );
  const sum = total(week);
  const { top: peak, ticks } = niceScale(
    Math.max(...split.map((d) => d.total)),
  );
  const used = names
    .map((name) => ({
      name,
      total: total(week.filter((r) => r.category === name)),
    }))
    .filter((c) => c.total)
    .sort((a, b) => b.total - a.total);
  const label = (d: string) =>
    cal.displayDate(d, { month: "short", day: "numeric" });
  return (
    <div className="spGrid">
      <section className="spCard">
        <div className="spHead">
          <div className="weekNav">
            <button
              className="iconButton"
              aria-label="Previous week"
              onClick={() => move(-1)}
            >
              <ChevronLeft />
            </button>
            <h3>
              {current ? "This week" : "Week of " + label(days[0])} ·{" "}
              {label(days[0])} – {label(days[6])}
            </h3>
            <button
              className="iconButton"
              aria-label="Next week"
              disabled={current}
              onClick={() => move(1)}
            >
              <ChevronRight />
            </button>
          </div>
          <span className="spVerdict">
            {money(sum)}{" "}
            {before > 0 && (
              <small>
                {signed(sum - before)}
                {money(Math.abs(sum - before))} vs last week
              </small>
            )}
          </span>
        </div>
        <div className="spLegend">
          {used.map((c) => (
            <span key={c.name}>
              <i style={{ background: colorOf(names, c.name) }} />
              {c.name}
            </span>
          ))}
        </div>
        <div className="wkBars" role="group" aria-label="Spending by day">
          <GridLines ticks={ticks} top={peak} />
          {split.map((d) => (
            <div
              key={d.date}
              className={
                "wkDay" +
                (d.date > today ? " future" : "") +
                (d.date === today ? " today" : "")
              }
              aria-label={
                label(d.date) +
                ", spent " +
                money(d.total) +
                d.categories
                  .map((c) => ", " + c.name + " " + money(c.total))
                  .join("")
              }
              role="img"
            >
              <span>
                {d.total ? money(d.total) : d.date > today ? "" : "0"}
              </span>
              <b style={{ height: d.total ? barHeight(d.total, peak) : 0 }}>
                {d.categories.map((c) => (
                  <i
                    key={c.name}
                    style={{
                      flex: c.total,
                      background: colorOf(names, c.name),
                    }}
                  />
                ))}
              </b>
              <small>
                {cal.displayDate(d.date, { weekday: "short", day: "numeric" })}
              </small>
            </div>
          ))}
        </div>
      </section>
      <section className="spCard">
        <div className="spHead">
          <h3>{current ? "This week" : "The week"} by category</h3>
        </div>
        {!used.length && <p className="buyEmpty">Nothing spent this week.</p>}
        {used.map((c) => (
          <div className="spTop" key={c.name}>
            <span className="buyArt">{categoryIcon(categories, c.name)}</span>
            <span className="spCatMain">
              <bdi>{c.name}</bdi>
              <span className="track">
                <i
                  style={{
                    width: (100 * c.total) / (sum || 1) + "%",
                    background: colorOf(names, c.name),
                  }}
                />
              </span>
            </span>
            <b>{money(c.total)}</b>
          </div>
        ))}
      </section>
    </div>
  );
}

const sorts = [
  { value: "often", label: "Often" },
  { value: "spent", label: "Spent" },
  { value: "recent", label: "Recent" },
];

export function ByItem({
  rows,
  month,
  today,
  pick,
  initialItem,
  openOrder,
  openExpense,
}: {
  rows: Row[];
  month: string;
  today: string;
  pick: (month: string) => void;
  initialItem?: string;
  openOrder?: (id: number) => void;
  openExpense?: (id: number) => void;
}) {
  const cal = useCalendar();
  const [query, search] = useState(""),
    [chosen, choose] = useState(initialItem ?? ""),
    [sort, sortBy] = useState("often");
  const q = itemKey(query);
  const list = itemGroups(rows)
    .filter((g) => (itemKey(g.title) + " " + itemKey(g.category)).includes(q))
    .sort((a, b) =>
      sort === "spent"
        ? b.total - a.total
        : sort === "recent"
          ? b.rows[b.rows.length - 1].date.localeCompare(
              a.rows[a.rows.length - 1].date,
            )
          : 0,
    );
  const item = list.find((g) => g.key === chosen) ?? list[0];
  const data = item && trend(item.rows, month, today, "", 6, cal);
  const buys = item
    ? item.rows
        .filter((r) => r.qty && r.unit)
        .map((r) => ({
          date: r.date,
          qty: r.qty!,
          unit: r.unit!,
          total: r.amount,
        }))
    : [];
  return (
    <div className="itemCols">
      <div className="itemList">
        <SearchBox label="Search items" value={query} set={search} />
        <SegmentedControl
          label="Sort items"
          options={sorts}
          value={sort}
          onChange={sortBy}
        />
        <small className="itemNote">{count(list.length, "item")}</small>
        {list.map((g) => (
          <button
            key={g.key}
            className="itemRow"
            aria-pressed={g.key === item?.key}
            onClick={() => choose(g.key)}
          >
            <span className="buyArt">{g.icon}</span>
            <span className="grow">
              <bdi>{g.title}</bdi>
              <small>
                {g.category} ·{" "}
                {itemsIn(g.rows) > g.rows.length
                  ? itemsIn(g.rows) +
                    " × " +
                    priceEach(g.total, itemsIn(g.rows))
                  : g.rows.length + "×"}
              </small>
            </span>
            <b>{money(g.total)}</b>
          </button>
        ))}
        {!list.length && (
          <p className="buyEmpty">
            {rows.length ? "No items match your search." : "No spending yet."}
          </p>
        )}
      </div>
      {item && data ? (
        <div className="itemDetail">
          <div className="identity">
            <span className="buyArt">{item.icon}</span>
            <span className="grow">
              <h2 dir="auto">{item.title}</h2>
              <small>{item.category}</small>
            </span>
          </div>
          <div className="buyCards">
            <div>
              <small>Price per item</small>
              <strong>{priceEach(item.total, itemsIn(item.rows))}</strong>
              <em>
                {count(itemsIn(item.rows), "item")} in{" "}
                {count(item.rows.length, "purchase")}
              </em>
            </div>
            <div>
              <small>Last 6 months</small>
              <strong>
                {money(data.series.reduce((n, s) => n + s.total, 0))}
              </strong>
              <em>Total spent</em>
            </div>
            <div>
              <small>Average a month</small>
              <strong>
                {data.average === undefined ? "—" : money(data.average)}
              </strong>
              <em>Complete earlier months</em>
            </div>
            <div>
              <small>All time</small>
              <strong>{money(item.total)}</strong>
              <em>Since {cal.displayDate(item.rows[0].date)}</em>
            </div>
          </div>
          <section className="spCard">
            <div className="spHead">
              <h3>Spend by month</h3>
            </div>
            <MonthBars
              series={data.series}
              month={month}
              today={today}
              label={item.title + " spending by month, last 6 months"}
              pick={pick}
            />
          </section>
          {buys.length >= 6 ? (
            <UnitPrice rows={buys} />
          ) : (
            !!buys.length && (
              <p className="itemNote">
                The unit-price line appears from the sixth purchase with a unit
                price ({buys.length} so far).
              </p>
            )
          )}
          <section className="spCard">
            <div className="spHead">
              <h3>Purchases</h3>
            </div>
            {[...item.rows].reverse().map((r) => (
              <button
                key={r.key}
                className="itemRow itemPurchase"
                onClick={() =>
                  r.order
                    ? openOrder?.(r.order.id)
                    : r.expense && openExpense?.(r.expense.id)
                }
              >
                <span className="grow">
                  {cal.displayDate(r.date, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
                <span>
                  {r.qty ? r.qty + " × " + priceEach(r.amount, r.qty) : ""}
                </span>
                <b>{money(r.amount)}</b>
              </button>
            ))}
          </section>
        </div>
      ) : (
        <p className="buyEmpty">Pick an item to see what you spent on it.</p>
      )}
    </div>
  );
}

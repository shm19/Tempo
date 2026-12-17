import { useMemo, useState, type ReactNode } from "react";
import { ChartColumn, Settings2 } from "lucide-react";
import { type Draft, type ExpenseCategory, type Item } from "./model";
import { preference } from "./Personal";
import { SegmentedControl } from "./SegmentedControl";
import { Counter } from "./Counter";
import { useCalendar, useMonth } from "./CalendarContext";
import { Limits } from "./Limits";
import { useSettingsWrite } from "./useSettingsWrite";
import { MonthPicker, SpendingTiles, count } from "./SpendingParts";
import {
  categoriesOf,
  categoryTotals,
  comparison,
  expenseRows,
  inMonth,
  limitState,
  monthsOf,
  previousMonth,
  stateFor,
  topDescriptions,
  total,
  trend,
  verdict,
  type LimitState,
} from "./expenseData";
import { money } from "./purchases";
import "./BuyingList.css";
import "./Expenses.css";
import "./Spending.css";

type Props = {
  items: Item[];
  today: string;
  put: (x: Item | Draft, quiet?: boolean) => Promise<Item>;
  help: (text: string, error?: boolean) => void;
  menuButton: ReactNode;
  initialMonth?: string;
};
const tabs = [
  { value: "Overview", label: "Overview" },
  { value: "By category", label: "By category" },
  { value: "Trends", label: "Trends" },
] as const;
type Tab = (typeof tabs)[number]["value"];
const labels = { near: "Near limit", over: "Over limit" } as const;
const signed = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "");

type Line = { value: number; label: string; kind: "average" | "limit" };
function MonthBars({
  series,
  month,
  today,
  label,
  lines = [],
  category,
  projected,
  pick,
}: {
  series: ReturnType<typeof trend>["series"];
  month: string;
  today: string;
  label: string;
  lines?: Line[];
  category?: ExpenseCategory;
  projected?: number;
  pick: (month: string) => void;
}) {
  const cal = useCalendar();
  const now = cal.monthKey(today);
  const peak = Math.max(
    1,
    ...series.map((s) => s.total),
    ...lines.map((l) => l.value),
    projected ?? 0,
  );
  const status = (n: number): LimitState => stateFor(n, category);
  return (
    <div className="spPlot">
      <div className="spLegend">
        <span>
          <i />
          Expenses
        </span>
        <span>
          <i className="buying" />
          Buying list
        </span>
        {lines.map((l) => (
          <span key={l.kind} className={l.kind}>
            <i />
            {l.label} {money(l.value)}
          </span>
        ))}
        {projected !== undefined && (
          <span className="pace">
            <i />
            On pace {money(projected)}
          </span>
        )}
      </div>
      <div className="spBars" role="group" aria-label={label}>
        {lines.map((l) => (
          <u
            key={l.kind}
            aria-hidden="true"
            className={l.kind}
            style={{
              bottom:
                "calc(var(--spLabel) + var(--spBar) * " + l.value / peak + ")",
            }}
          />
        ))}
        {series.map((s) => {
          const ghost =
            projected !== undefined && s.month === now && month === now
              ? projected - s.total
              : 0;
          return (
            <button
              key={s.month}
              type="button"
              aria-pressed={s.month === month}
              aria-label={
                (category ? category.name + ", " : "") +
                cal.monthLabel(s.month) +
                (s.month === now ? " so far" : "") +
                ", spent " +
                money(s.total) +
                ", " +
                money(s.buying) +
                " from the Buying list" +
                (ghost > 0 ? ", on pace for " + money(projected ?? 0) : "")
              }
              onClick={() => pick(s.month)}
            >
              <span>{money(s.total)}</span>
              {ghost > 0 && (
                <em
                  aria-hidden="true"
                  style={{ height: (ghost * 140) / peak }}
                />
              )}
              <b
                className={status(s.total)}
                style={{
                  height: s.total ? Math.max(4, (s.total * 140) / peak) : 2,
                }}
              >
                <i
                  style={{ height: (100 * s.buying) / (s.total || 1) + "%" }}
                />
              </b>
              <small>
                {cal.displayDate(cal.monthStart(s.month), { month: "short" })}
                {s.month === now ? " so far" : ""}
              </small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Spending({
  items,
  today,
  put,
  help,
  menuButton,
  initialMonth,
}: Props) {
  const cal = useCalendar();
  const now = cal.monthKey(today);
  const [month, setMonth] = useMonth(() =>
    initialMonth && initialMonth < now ? initialMonth : now,
  );
  const [tab, setTab] = useState<Tab>("Overview"),
    [chosen, choose] = useState("Eating out"),
    [limits, showLimits] = useState(false);
  const prefs = preference(items, today);
  const settings = useSettingsWrite(prefs, put, help);
  const categories = categoriesOf(prefs.data.expenseCategories);
  const mapping = prefs.data.groupCategories;
  const rows = useMemo(
    () => expenseRows(items, categories, mapping),
    [items, categories, mapping],
  );
  const months = monthsOf(rows, today, month, cal).filter((m) => m <= now);
  const monthly = inMonth(rows, month, cal);
  const spent = total(monthly);
  const names = categoryTotals(rows, categories);
  const category = names.some((c) => c.name === chosen) ? chosen : "";
  const found = categories.find((c) => c.name === category);
  const data = trend(rows, month, today, category, 6, cal);
  const limit = found?.limit;
  const lines: Line[] = [
    ...(data.average
      ? [{ value: data.average, label: "Average", kind: "average" as const }]
      : []),
    ...(limit
      ? [{ value: limit, label: "Limit", kind: "limit" as const }]
      : []),
  ];
  const before = cal.monthLabel(previousMonth(month, cal));
  const by = categoryTotals(monthly, categories)
    .map((c) => {
      const known = categories.find((k) => k.name === c.name);
      const status = limitState(
        rows,
        known ?? ({ name: c.name } as ExpenseCategory),
        month,
        cal,
      );
      return {
        ...c,
        ...status,
        count: monthly.filter((r) => r.category === c.name).length,
        versus: comparison(
          rows.filter((r) => r.category === c.name),
          month,
          today,
          cal,
        ),
      };
    })
    .filter((c) => c.total || c.limit)
    .sort((a, b) => b.total - a.total);
  const each = names
    .map((c) => ({
      ...c,
      limit: categories.find((k) => k.name === c.name)?.limit,
      data: trend(rows, month, today, c.name, 6, cal),
    }))
    .filter((c) => c.data.series.some((s) => s.total));
  const top = topDescriptions(monthly);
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
        backLabel="Spending"
      />
    );
  return (
    <div className="buyPage">
      <section className="buyMain">
        <div className="buyHeader">
          {menuButton}
          <ChartColumn />
          <h1>Spending</h1>
          <span className="grow" />
          <MonthPicker months={months} month={month} pick={setMonth} />
          <button onClick={() => showLimits(true)}>
            <Settings2 />
            <span>Limits</span>
          </button>
        </div>
        <p className="limitsLead">
          Expenses and Buying list purchases together, each counted once.
        </p>
        <div className="buyTools">
          <SegmentedControl
            label="Spending views"
            options={tabs}
            value={tab}
            onChange={setTab}
          />
        </div>
        {tab === "Overview" && (
          <>
            <SpendingTiles rows={rows} month={month} today={today} />
            <div className="spGrid">
              <section className="spCard">
                <h3>Last 6 months</h3>
                <MonthBars
                  series={trend(rows, month, today, "", 6, cal).series}
                  month={month}
                  today={today}
                  label="Spending by month, last 6 months"
                  pick={setMonth}
                />
              </section>
              <section className="spCard">
                <div className="spHead">
                  <h3>Top descriptions</h3>
                  <small>{cal.monthLabel(month)}</small>
                </div>
                {!top.length && (
                  <p className="buyEmpty">
                    Nothing spent in {cal.monthLabel(month)}.
                  </p>
                )}
                {top.map((g) => (
                  <div className="spTop" key={g.row.key}>
                    <span className="buyArt">{g.row.icon}</span>
                    <span className="spCatMain">
                      <bdi>{g.row.description}</bdi>
                      <small>
                        {g.row.category} · {g.count}×
                      </small>
                    </span>
                    <b>{money(g.total)}</b>
                  </div>
                ))}
              </section>
            </div>
          </>
        )}
        {tab === "By category" && (
          <section className="spCard">
            <div className="spHead">
              <h3>By category · {cal.monthLabel(month)}</h3>
              <b>{money(spent)}</b>
            </div>
            {!by.length && (
              <p className="buyEmpty">
                Nothing spent in {cal.monthLabel(month)}.
              </p>
            )}
            <div className="spCats">
              {by.map((c) => {
                const diff = c.versus.now - c.versus.before;
                return (
                  <button
                    key={c.name}
                    type="button"
                    className="spCat"
                    title={"Show " + c.name + " over 6 months"}
                    onClick={() => {
                      choose(c.name);
                      setTab("Trends");
                    }}
                  >
                    <span className="buyArt">{c.icon}</span>
                    <span className="spCatMain">
                      <span className="spHead">
                        <bdi>{c.name}</bdi>
                        <b>{money(c.total)}</b>
                      </span>
                      <small>
                        {spent ? Math.round((100 * c.total) / spent) : 0}% of
                        the month · {count(c.count, "expense")}
                      </small>
                      <small>
                        {diff
                          ? signed(diff) +
                            money(Math.abs(diff)) +
                            (c.versus.percent === undefined
                              ? " · new"
                              : " · " +
                                signed(c.versus.percent) +
                                Math.abs(c.versus.percent) +
                                "%")
                          : "No change"}{" "}
                        vs {before}
                      </small>
                      {c.limit ? (
                        <span className={"limitsSpent " + c.state}>
                          <progress
                            aria-label={c.name + " against its limit"}
                            value={Math.min(c.total, c.limit)}
                            max={c.limit}
                          />
                          <span>
                            {c.state === "near" || c.state === "over"
                              ? labels[c.state] + " · "
                              : ""}
                            {Math.round((100 * c.total) / c.limit)}% of{" "}
                            {money(c.limit)}
                          </span>
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
        {tab === "Trends" && (
          <>
            <div
              className="expenseChips"
              role="group"
              aria-label="Trend category"
            >
              <button aria-pressed={!category} onClick={() => choose("")}>
                All
              </button>
              {names.map((c) => (
                <button
                  key={c.name}
                  aria-pressed={category === c.name}
                  onClick={() => choose(c.name)}
                >
                  <span aria-hidden="true">{c.icon}</span> {c.name}
                </button>
              ))}
            </div>
            {category ? (
              <>
                <section className="spCard">
                  <div className="spHead">
                    <h3>{category} · last 6 months</h3>
                    <span className="spVerdict">
                      {verdict(data, month, cal)}
                    </span>
                  </div>
                  <MonthBars
                    series={data.series}
                    month={month}
                    today={today}
                    label={category + " spending by month, last 6 months"}
                    lines={lines}
                    category={found}
                    projected={data.current ? data.projected : undefined}
                    pick={setMonth}
                  />
                </section>
                <div className={"buyCards" + (limit ? " spFour" : "")}>
                  <div>
                    <small>Average</small>
                    <strong>
                      {data.average === undefined ? (
                        "—"
                      ) : (
                        <Counter value={data.average} format={money} />
                      )}
                    </strong>
                    <em>Complete earlier months</em>
                  </div>
                  <div>
                    <small>
                      {data.current
                        ? "This month so far"
                        : cal.monthLabel(month)}
                    </small>
                    <strong>
                      <Counter value={data.spent} format={money} />
                    </strong>
                    <em>
                      {count(
                        monthly.filter((r) => r.category === category).length,
                        "expense",
                      )}
                    </em>
                  </div>
                  <div>
                    <small>
                      {data.current ? "On pace for" : "Month total"}
                    </small>
                    <strong>
                      <Counter value={data.projected} format={money} />
                    </strong>
                    <em>
                      {data.current
                        ? "Linear by days elapsed"
                        : "The actual total"}
                    </em>
                  </div>
                  {limit ? (
                    <div>
                      <small>Limit</small>
                      <strong>{money(limit)}</strong>
                      <em>
                        {labels[
                          stateFor(data.spent, found) as "near" | "over"
                        ] ?? "Within limit"}
                      </em>
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <section className="spCard">
                <div className="spHead">
                  <h3>Each category by month</h3>
                  <small>Last 6 months</small>
                </div>
                {each.map((c) => {
                  const peak = Math.max(
                    1,
                    ...c.data.series.map((s) => s.total),
                    c.limit ?? 0,
                  );
                  const at = c.data.series.findIndex((s) => s.month === month);
                  const pct = c.data.percent;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      className="spCat spEach"
                      title={"Follow " + c.name}
                      onClick={() => choose(c.name)}
                    >
                      <span className="buyArt">{c.icon}</span>
                      <span className="spCatMain">
                        <bdi>{c.name}</bdi>
                        <small>avg {money(c.data.average ?? 0)} a month</small>
                      </span>
                      <span className="spSpark" aria-hidden="true">
                        {c.data.series.map((s, i) => (
                          <i
                            key={s.month}
                            className={i === at ? "on" : ""}
                            style={{
                              height: Math.max(2, (s.total * 28) / peak),
                            }}
                          />
                        ))}
                      </span>
                      <span className="spEachValue">
                        <b>{money(c.data.spent)}</b>
                        <small>
                          {c.data.current
                            ? "pace " + money(c.data.projected) + " · "
                            : ""}
                          {pct === undefined
                            ? "—"
                            : signed(pct) + Math.abs(pct) + "% vs avg"}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </section>
            )}
          </>
        )}
      </section>
    </div>
  );
}

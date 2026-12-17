import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ReceiptText,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Dropdown } from "./Dropdown";
import { useCalendar } from "./CalendarContext";
import {
  comparison,
  coverage,
  inMonth,
  stateFor,
  total,
  trend,
  type LimitState,
  type Row,
} from "./expenseData";
import type { ExpenseCategory } from "./model";
import { money } from "./purchases";

export const count = (n: number, word: string) =>
  n + " " + word + (n === 1 ? "" : "s");

export function MonthPicker({
  months,
  month,
  pick,
  all,
}: {
  months: string[];
  month: string;
  pick: (month: string) => void;
  all?: boolean;
}) {
  const cal = useCalendar();
  const at = months.indexOf(month);
  return (
    <div className="expenseMonth">
      <button
        aria-label="Previous month"
        disabled={all || at >= months.length - 1}
        onClick={() => pick(months[at + 1])}
      >
        <ChevronLeft />
      </button>
      {all ? (
        <span>All months</span>
      ) : (
        <Dropdown
          label="Month"
          value={month}
          options={months.map((value) => ({
            value,
            label: cal.monthLabel(value),
          }))}
          onChange={pick}
        />
      )}
      <button
        aria-label="Next month"
        disabled={all || at <= 0}
        onClick={() => pick(months[at - 1])}
      >
        <ChevronRight />
      </button>
    </div>
  );
}

export function SpendingTiles({
  rows,
  month,
  today,
}: {
  rows: Row[];
  month: string;
  today: string;
}) {
  const cal = useCalendar();
  const monthly = inMonth(rows, month, cal);
  const spent = total(monthly);
  const versus = comparison(rows, month, today, cal);
  const cover = coverage(month, today, spent, cal);
  const percent = versus.percent;
  return (
    <div className="buyCards">
      <div>
        <small>
          <ReceiptText />
          {cover.current
            ? "Spent this month"
            : "Spent in " + cal.monthLabel(month)}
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
          vs {cal.monthLabel(versus.previous)}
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
            ? cal.displayDate(cal.monthStart(month), { month: "short" }) +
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
  );
}

export type Line = { value: number; label: string; kind: "average" | "limit" };
export function MonthBars({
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

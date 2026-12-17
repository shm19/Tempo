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
import { comparison, coverage, inMonth, total, type Row } from "./expenseData";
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

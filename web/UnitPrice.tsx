import { useId } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { shift } from "./model";
import { useCalendar } from "./CalendarContext";
import { priceEach } from "./expenseData";
import { money } from "./purchases";
import "./UnitPrice.css";

export type Buy = { date: string; qty: number; unit: number; total: number };
export function UnitPrice({ rows }: { rows: Buy[] }) {
  const { displayDate, monthKey } = useCalendar();
  const short = (date: string) =>
    displayDate(date, { month: "short", day: "numeric" });
  const full = (date: string) =>
    displayDate(date, { month: "short", day: "numeric", year: "numeric" });
  const id = useId();
  const first = rows[0],
    last = rows.at(-1)!;
  const diff = last.unit - first.unit;
  const days = new Map<string, Buy[]>();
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
  const n = Math.min(3, Math.floor(span / 86400000));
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
              {i === 0 ||
              monthKey(d).slice(0, 4) !== monthKey(labels[i - 1]).slice(0, 4)
                ? full(d)
                : short(d)}
            </span>
          ))}
          {dates.map((d, i) => {
            const purchases = days.get(d)!;
            const at = x(d),
              left = i ? (x(dates[i - 1]) + at) / 2 : 0,
              right = i + 1 < dates.length ? (x(dates[i + 1]) + at) / 2 : 100;
            const pos = (100 * (at - left)) / (right - left) + "%";
            const lines = purchases.map(
              (r) =>
                r.qty +
                " × " +
                priceEach(r.total, r.qty) +
                " = " +
                money(r.total),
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
                {purchases.map((r, k) => (
                  <span
                    key={k}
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

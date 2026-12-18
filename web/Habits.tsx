import { useDirection } from "./direction";
import { Counter } from "./Counter";
import { useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Minus,
  Plus,
  Pencil,
  X,
  Zap,
  Heart,
  BookOpen,
  Sun,
  Guitar,
  Footprints,
  Target,
} from "lucide-react";
import {
  habitDue,
  habitCount,
  shift,
  changeDay,
  type Item,
  type Props,
} from "./model";
import { gregorianCalendar, type Calendar } from "./calendar";
import { useCalendar } from "./CalendarContext";
import "./Habits.css";
const monthBounds = ({ monthKey, monthStart, shiftMonth }: Calendar) => ({
  monthStart: (date: string) => monthStart(monthKey(date)),
  after: (start: string) => monthStart(shiftMonth(monthKey(start), 1)),
});
const count = (h: Item, date: string) => !!h.data.days?.includes(date);
const dates = (start: string, n: number) =>
  Array.from({ length: n }, (_, i) => shift(start, i));
export function stats(
  h: Item,
  start: string,
  today: string,
  cal: Calendar = gregorianCalendar,
) {
  const end = monthBounds(cal).after(start);
  const logs = new Set(
    (h.data.days || []).filter((d) => d >= h.date && d <= today),
  );
  const month = dates(start, 31).filter((d) => d < end);
  const eligible = month.filter((d) => habitDue(h, d) && d <= today);
  const checked = eligible.filter((d) => logs.has(d));
  let streak = 0;
  for (
    let day = today;
    day >= h.date && streak < logs.size;
    day = shift(day, -1)
  ) {
    if (!habitDue(h, day)) continue;
    if (logs.has(day)) streak++;
    else if (day !== today) break;
  }
  return {
    checked,
    month,
    total: logs.size,
    streak,
    eligible: eligible.length,
  };
}
export function Badge({ habit: h }: { habit: Item }) {
  const icon = /read|study|trad/i.test(h.title)
    ? BookOpen
    : /walk|run/i.test(h.title)
      ? Footprints
      : /morning|wake/i.test(h.title)
        ? Sun
        : /guitar/i.test(h.title)
          ? Guitar
          : /journal|feel/i.test(h.title)
            ? Heart
            : Target;
  const Icon = icon;
  return (
    <span className={"hbIcon hb" + (h.id % 5)}>{h.data.icon || <Icon />}</span>
  );
}
export function Habits({
  items,
  today,
  edit,
  put,
  help,
  initialId,
}: Props & { initialId?: number; help: (s: string, error?: boolean) => void }) {
  const cal = useCalendar();
  const { dayOfMonth, weekOffset, weekdayLabels, displayDate } = cal;
  const { monthStart, after } = monthBounds(cal);
  const habits = items.filter((h) => h.kind === "habit");
  const [chosen, choose] = useState(today),
    [end, setEnd] = useState(today),
    [id, select] = useState(initialId),
    [monthDay, setMonth] = useState(monthStart(today));
  const month = monthStart(monthDay);
  const selected = habits.find((h) => h.id === id);
  const summary = selected && stats(selected, month, today, cal);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.("(min-width: 1040px)");
    if (!mq) return;
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const size = wide && !selected ? 14 : 7;
  const span = size === 14 ? "fourteen days" : "seven days";
  const last = chosen < shift(end, 1 - size) ? shift(chosen, size - 1) : end;
  const week = dates(shift(last, 1 - size), size);
  const strip = useDirection(last),
    historyGrid = useDirection(month);
  const toggle = (h: Item, d: string, delta = 1) =>
    habitDue(h, d) &&
    d <= today &&
    put(changeDay(h, d, delta)).catch((e) => help(String(e), true));
  function pick(d: string) {
    choose(d);
    setMonth(monthStart(d));
  }
  function move(d: string) {
    if (d > today) d = today;
    setEnd(d);
    pick(d);
  }
  function create(title = "") {
    edit({ kind: "habit", title, date: today, data: { days: [] } });
  }
  return (
    <div className={"hb " + (selected ? "hasHabit" : "")}>
      <section>
        <div className="flex">
          <button
            aria-label={"Previous " + span}
            onClick={() => move(shift(last, -size))}
          >
            <ChevronLeft />
          </button>
          <button onClick={() => move(today)}>Today</button>
          <button
            aria-label={"Next " + span}
            disabled={last >= today}
            onClick={() => move(shift(last, size))}
          >
            <ChevronRight />
          </button>
          <span className="grow" />
          <button className="primary" onClick={() => create()}>
            <Plus /> New habit
          </button>
        </div>
        <div
          ref={strip}
          className="hbWeek"
          style={{ gridTemplateColumns: "repeat(" + size + ", minmax(0,1fr))" }}
        >
          {week.map((d) => {
            const eligible = habits.filter((h) => habitDue(h, d));
            const done = eligible.filter((h) => count(h, d)).length;
            return (
              <button
                key={d}
                aria-label={
                  d + ", " + done + " of " + eligible.length + " habits"
                }
                aria-pressed={chosen === d}
                onClick={() => pick(d)}
              >
                <small>{displayDate(d, { weekday: "short" })}</small>
                <b>{dayOfMonth(d)}</b>
                <i
                  style={{
                    background:
                      "conic-gradient(var(--mint) " +
                      (done * 100) / (eligible.length || 1) +
                      "%,var(--line) 0)",
                  }}
                />
              </button>
            );
          })}
        </div>
        <div className="hbDate">
          {displayDate(chosen)} ·{" "}
          {habits.filter((h) => habitDue(h, chosen) && count(h, chosen)).length}{" "}
          of {habits.filter((h) => habitDue(h, chosen)).length} checked
        </div>
        {habits.map((h) => {
          const s = stats(h, month, today, cal);
          return (
            <div
              key={h.id}
              data-record={h.id}
              className={"hbRow " + (id === h.id ? "hbActive" : "")}
            >
              <button
                className="hbName"
                aria-expanded={id === h.id}
                onClick={() => {
                  select(id === h.id ? undefined : h.id);
                  setMonth(monthStart(chosen));
                }}
              >
                <Badge habit={h} />
                <span>
                  {h.title}
                  <small>
                    <Zap />
                    {s.total} total <Flame />
                    {s.streak} day streak
                  </small>
                </span>
              </button>
              {!habitDue(h, chosen) ? (
                <small>Off day</small>
              ) : (
                (h.data.goal || 1) > 1 && (
                  <>
                    {habitCount(h, chosen) > 0 && (
                      <button
                        aria-label={"Remove one check-in for " + h.title}
                        onClick={() => toggle(h, chosen, -1)}
                      >
                        <Minus />
                      </button>
                    )}
                    <small>
                      {habitCount(h, chosen)}/{h.data.goal}
                    </small>
                  </>
                )
              )}
              <button
                className="hbCheck"
                aria-label={h.title + " " + chosen}
                disabled={!habitDue(h, chosen) || chosen > today}
                aria-pressed={count(h, chosen)}
                onClick={() => toggle(h, chosen)}
              >
                {count(h, chosen) ? (
                  <Check />
                ) : habitDue(h, chosen) && (h.data.goal || 1) > 1 ? (
                  <Plus />
                ) : null}
              </button>
            </div>
          );
        })}
        {!habits.length && (
          <div className="empty">
            <h3>What would you like to repeat?</h3>
            {["Play guitar", "Take a walk", "Study trading"].map((t) => (
              <button key={t} onClick={() => create(t)}>
                {t}
              </button>
            ))}
          </div>
        )}
      </section>
      {selected && summary && (
        <aside className="hbDetails" aria-label="Habit details">
          <div className="flex">
            <Badge habit={selected} />
            <h2 className="grow">{selected.title}</h2>
            <button aria-label="Edit habit" onClick={() => edit(selected)}>
              <Pencil />
            </button>
            <button aria-label="Close habit" onClick={() => select(undefined)}>
              <X />
            </button>
          </div>
          <small>
            {selected.data.frequency === "weekly"
              ? selected.data.weekdays
                  ?.map(
                    (i) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][i],
                  )
                  .join(", ")
              : selected.data.frequency === "interval"
                ? "Every " + selected.data.interval + " days"
                : "Daily"}{" "}
            · {selected.data.goal || 1}×
            {selected.data.habitReminder
              ? " · " + selected.data.habitReminder
              : ""}
          </small>
          <div className="hbStats">
            <div>
              Monthly check-ins
              <b>
                <Counter value={summary.checked.length} /> of{" "}
                <Counter value={summary.eligible} /> days
              </b>
            </div>
            <div>
              All-time check-ins
              <b>
                <Counter value={summary.total} />
              </b>
            </div>
            <div>
              Monthly rate
              <b>
                {summary.eligible ? (
                  <Counter
                    value={Math.round(
                      (summary.checked.length * 100) / summary.eligible,
                    )}
                    format={(n) => n + "%"}
                  />
                ) : (
                  "—"
                )}
              </b>
            </div>
            <div>
              Current streak
              <b>
                <Counter value={summary.streak} />{" "}
                {summary.streak === 1 ? "day" : "days"}
              </b>
            </div>
          </div>
          <div className="hbHistory">
            <div className="flex">
              <button
                aria-label="Previous month"
                onClick={() => setMonth(monthStart(shift(month, -1)))}
              >
                <ChevronLeft />
              </button>
              <b className="grow">
                {displayDate(month, { month: "long", year: "numeric" })}
              </b>
              <button
                aria-label="Next month"
                disabled={month >= monthStart(today)}
                onClick={() => setMonth(after(month))}
              >
                <ChevronRight />
              </button>
            </div>
            <div ref={historyGrid} className="hbGrid">
              {weekdayLabels().map((d) => (
                <small key={d}>{d.slice(0, 2)}</small>
              ))}
              {summary.month.map((d, i) => (
                <button
                  key={d}
                  aria-label={"Check-in " + d}
                  style={
                    !i
                      ? {
                          gridColumnStart: 1 + weekOffset(d),
                        }
                      : undefined
                  }
                  title={
                    habitCount(selected, d) + " of " + (selected.data.goal || 1)
                  }
                  aria-current={d === today ? "date" : undefined}
                  aria-pressed={count(selected, d)}
                  disabled={d > today || !habitDue(selected, d)}
                  onClick={() => toggle(selected, d)}
                >
                  {count(selected, d) && <Check />}
                  {dayOfMonth(d)}
                  {!!selected.data.progress?.[d] && (
                    <small>
                      {habitCount(selected, d)}/{selected.data.goal}
                    </small>
                  )}
                </button>
              ))}
            </div>
            <small>
              {month < monthStart(selected.date)
                ? "Tracking started " + displayDate(selected.date)
                : "Select a date to add or undo a check-in."}
            </small>
          </div>
          <div className="hbLog">
            <b>Habit log</b>
            <p>
              {summary.checked.length
                ? summary.checked
                    .map((d) =>
                      displayDate(d, { month: "short", day: "numeric" }),
                    )
                    .join(" · ")
                : "No check-ins this month."}
            </p>
          </div>
        </aside>
      )}
    </div>
  );
}

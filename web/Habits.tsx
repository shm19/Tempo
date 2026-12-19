import { automationLabels } from "./automaticHabits";
import { EmojiGlyph } from "./EmojiPicker";
import { useDirection } from "./direction";
import { Counter } from "./Counter";
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Minus,
  Plus,
  Pencil,
  X,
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
  habitDays,
  shift,
  changeDay,
  type Item,
  type Props,
} from "./model";
import { gregorianCalendar, type Calendar } from "./calendar";
import { useCalendar } from "./CalendarContext";
import { clearPaneGhosts, closePane } from "./paneClose";
import "./Habits.css";
const monthBounds = ({ monthKey, monthStart, shiftMonth }: Calendar) => ({
  monthStart: (date: string) => monthStart(monthKey(date)),
  after: (start: string) => monthStart(shiftMonth(monthKey(start), 1)),
});
const count = (h: Item, date: string) =>
  habitCount(h, date) >= (h.data.goal || 1);
const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const weekdays = (h: Item, join: string) =>
  (h.data.weekdays ?? []).map((i) => weekdayNames[i]).join(join);
export const schedule = (h: Item) =>
  (h.data.frequency === "weekly" ? "Weekly" : "Daily") +
  ((h.data.goal || 1) > 1 ? " · " + h.data.goal + " a day" : "");
const stateText = (state: string, n: number, goal: number) =>
  state === "off"
    ? "off day"
    : goal > 1
      ? n + " of " + goal + (state === "miss" ? ", missed" : "")
      : state === "on"
        ? "checked in"
        : state === "miss"
          ? "missed"
          : "not checked in";
const dates = (start: string, n: number) =>
  Array.from({ length: n }, (_, i) => shift(start, i));
export function stats(
  h: Item,
  start: string,
  today: string,
  cal: Calendar = gregorianCalendar,
) {
  const end = monthBounds(cal).after(start);
  const logs = new Set(habitDays(h).filter((d) => d >= h.date && d <= today));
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
    <span className={"hbIcon hb" + (h.id % 5)}>
      {h.data.icon ? <EmojiGlyph value={h.data.icon} /> : <Icon />}
    </span>
  );
}
export function Habits({
  items,
  today,
  edit,
  put,
  help,
  initialId,
  menuButton,
}: Props & {
  initialId?: number;
  help: (s: string, error?: boolean) => void;
  menuButton?: ReactNode;
}) {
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
  const pane = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (id !== undefined) clearPaneGhosts();
  }, [id]);
  function close() {
    const from = id;
    closePane(
      pane.current,
      () => select(undefined),
      document.querySelector<HTMLElement>(
        '[data-record="' + from + '"] .hbName',
      ),
    );
  }
  function open(next: number) {
    if (next === id) return close();
    select(next);
    setMonth(monthStart(chosen));
  }
  useEffect(() => {
    if (!selected) return;
    function onKey(e: KeyboardEvent) {
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector("dialog[open]")
      )
        close();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const size = wide && !selected ? 14 : 7;
  const span = size === 14 ? "fourteen days" : "seven days";
  const last = chosen < shift(end, 1 - size) ? shift(chosen, size - 1) : end;
  const week = dates(shift(last, 1 - size), size);
  const dayLabel = (d: string) => {
    const eligible = habits.filter((h) => habitDue(h, d));
    const done = eligible.filter((h) => count(h, d)).length;
    return displayDate(d) + ", " + done + " of " + eligible.length + " habits";
  };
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
      <section className="hbMain">
        <header className="hbTop">
          {menuButton}
          <h1>Habits</h1>
          <small className="hbDate">
            {displayDate(chosen)} ·{" "}
            {
              habits.filter((h) => habitDue(h, chosen) && count(h, chosen))
                .length
            }{" "}
            of {habits.filter((h) => habitDue(h, chosen)).length} checked
          </small>
          <span className="grow" />
          <div className="hbNav">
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
          </div>
          <button className="primary" onClick={() => create()}>
            <Plus /> New habit
          </button>
        </header>
        {habits.length > 0 && (
          <div
            ref={strip}
            className={"hbTable" + (size === 14 ? " hbTwo" : "")}
            style={{
              gridTemplateColumns:
                "minmax(180px, 1.4fr) repeat(" +
                size +
                ", minmax(32px, 1fr)) 86px",
            }}
          >
            <div className="hbLine hbWeek">
              <span className="hbRange">
                {displayDate(week[0], { month: "short", day: "numeric" })} –{" "}
                {displayDate(last, { month: "short", day: "numeric" })}
              </span>
              {week.map((d) => {
                return (
                  <button
                    key={d}
                    className={d === today ? "hbToday" : undefined}
                    aria-label={dayLabel(d)}
                    aria-pressed={chosen === d}
                    onClick={() => pick(d)}
                  >
                    <small>{displayDate(d, { weekday: "short" })}</small>
                    <b>{dayOfMonth(d)}</b>
                  </button>
                );
              })}
              <span>Streak</span>
            </div>
            {[
              ...habits.filter((h) => !h.data.automation),
              ...habits.filter((h) => h.data.automation),
            ].map((h, i, all) => {
              const s = stats(h, month, today, cal);
              const goal = h.data.goal || 1;
              return (
                <Fragment key={h.id}>
                  {h.data.automation && !all[i - 1]?.data.automation && (
                    <h2 className="hbGroup">Updated automatically</h2>
                  )}
                  <div
                    data-record={h.id}
                    className={
                      "hbLine hbRow" + (id === h.id ? " hbActive" : "")
                    }
                  >
                    <span className="hbNameCell">
                      <button
                        className="hbName"
                        aria-expanded={id === h.id}
                        onClick={() => open(h.id)}
                      >
                        <Badge habit={h} />
                        <span>
                          {h.title}
                          <small>{schedule(h)}</small>
                        </span>
                      </button>
                    </span>
                    {week.map((d) => {
                      const due = habitDue(h, d);
                      const n = habitCount(h, d);
                      const state = !due
                        ? "off"
                        : n >= goal
                          ? "on"
                          : n
                            ? "part"
                            : d < today
                              ? "miss"
                              : "open";
                      const label = h.title + ", " + displayDate(d);
                      const counted = goal > 1;
                      return (
                        <span
                          key={d}
                          className={chosen === d ? "hbChosen" : undefined}
                        >
                          <button
                            className={
                              "hbCheck " + state + (d === today ? " today" : "")
                            }
                            aria-label={
                              label + ", " + stateText(state, n, goal)
                            }
                            title={stateText(state, n, goal)}
                            disabled={!due || d > today}
                            aria-pressed={count(h, d)}
                            onClick={() =>
                              !(counted && n >= goal) && toggle(h, d)
                            }
                            onContextMenu={(e) => {
                              if (!counted || !n) return;
                              e.preventDefault();
                              toggle(h, d, -1);
                            }}
                          >
                            {state === "on" ? <Check /> : state === "part" && n}
                          </button>
                          {counted && n > 0 && d <= today && (
                            <button
                              className="hbLess"
                              aria-label={"Remove one check-in, " + label}
                              onClick={() => toggle(h, d, -1)}
                            >
                              <Minus />
                            </button>
                          )}
                        </span>
                      );
                    })}
                    <span className="hbStreak">
                      {s.streak ? (
                        <>
                          <Flame />
                          {s.streak} {s.streak === 1 ? "day" : "days"}
                        </>
                      ) : (
                        "—"
                      )}
                    </span>
                  </div>
                </Fragment>
              );
            })}
          </div>
        )}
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
        <aside ref={pane} className="hbDetails" aria-label="Habit details">
          <div className="flex">
            <Badge habit={selected} />
            <h2 className="grow">{selected.title}</h2>
            <button
              className="iconButton"
              aria-label="Edit habit"
              onClick={() => edit(selected)}
            >
              <Pencil />
            </button>
            <button
              className="iconButton"
              aria-label="Close habit"
              onClick={close}
            >
              <X />
            </button>
          </div>
          <small className="hbMeta">
            {selected.data.frequency === "weekly"
              ? ["Weekly", weekdays(selected, ", ")].filter(Boolean).join(" · ")
              : "Daily"}{" "}
            · {selected.data.goal || 1}×
            {selected.data.habitReminder
              ? " · " + selected.data.habitReminder
              : ""}
          </small>
          {selected.data.automation && (
            <p className="hbMeta">
              {automationLabels[selected.data.automation]} You can still check
              or uncheck a day. An unchecked automatic day stays unchecked even
              if the activity happens later.
            </p>
          )}
          <div className="hbPaneDays" role="group" aria-label="Pick a day">
            {week.map((d) => (
              <button
                key={d}
                aria-label={dayLabel(d)}
                aria-pressed={chosen === d}
                onClick={() => pick(d)}
              >
                <small>{displayDate(d, { weekday: "short" })}</small>
                <b>{dayOfMonth(d)}</b>
              </button>
            ))}
          </div>
          {(selected.data.goal || 1) > 1 &&
            habitDue(selected, chosen) &&
            chosen <= today && (
              <div className="hbCount">
                <span className="grow">{displayDate(chosen)}</span>
                <button
                  aria-label={"Remove one check-in for " + selected.title}
                  disabled={!habitCount(selected, chosen)}
                  onClick={() => toggle(selected, chosen, -1)}
                >
                  <Minus />
                </button>
                <b>
                  {habitCount(selected, chosen)}/{selected.data.goal}
                </b>
                <button
                  aria-label={"Add one check-in for " + selected.title}
                  disabled={
                    habitCount(selected, chosen) >= (selected.data.goal || 1)
                  }
                  onClick={() => toggle(selected, chosen)}
                >
                  <Plus />
                </button>
              </div>
            )}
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
                  onClick={() =>
                    !(
                      (selected.data.goal || 1) > 1 &&
                      habitCount(selected, d) >= (selected.data.goal || 1)
                    ) && toggle(selected, d)
                  }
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
            <b>Check-ins this month</b>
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

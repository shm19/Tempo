import { chime } from "./Reminder";
import { Attention } from "./Attention";
import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  BookHeart,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  HeartPulse,
  NotebookPen,
  Paperclip,
  Plus,
  Timer,
  SquarePen,
  Target,
  Send,
  Terminal,
  Settings2,
} from "lucide-react";
import { Mood } from "./Editor";
import {
  byDate,
  changeDay,
  displayDate,
  faces,
  minutes,
  moods,
  newJournal,
  shift,
  timeNow,
  type Draft,
  type Item,
  type Props,
} from "./model";
export type DailyProps = Props & {
  go: (x: string) => void;
  telegram: boolean;
  help: (s: string) => void;
  query: string;
};
export function blank(
  kind: "note" | "activity" | "habit",
  date: string,
): Draft {
  return {
    kind,
    date,
    title: "",
    data:
      kind === "activity"
        ? { time: timeNow(), minutes: 30, list: "Inbox" }
        : kind === "habit"
          ? { days: [] }
          : { body: "" },
  };
}
export const preference = (items: Item[], today: string): Item | Draft =>
  items.find((x) => x.kind === "settings") || {
    kind: "settings",
    title: "Preferences",
    date: today,
    data: { reminder: "22:00", breakMinutes: 90 },
  };
export function Daily({ items, today, edit, go }: DailyProps) {
  const journal =
    items.find((x) => x.kind === "journal" && x.date === today) ||
    newJournal(today);
  const habits = items.filter((x) => x.kind === "habit");
  return (
    <div className="daily">
      <div className="flex wrap">
        <button onClick={() => edit(journal)}>
          <BookHeart />
          {journal.data.mood ? "Today’s journal" : "How are you feeling?"}
        </button>
        <Mood
          value={journal.data.mood}
          onChange={(mood) =>
            edit({ ...journal, data: { ...journal.data, mood } })
          }
        />
      </div>
      <div className="shortcuts">
        <button onClick={() => go("Habits")}>
          <Target />
          {habits.length
            ? habits.filter((h) => h.data.days?.includes(today)).length +
              "/" +
              habits.length +
              " "
            : ""}
          Habits
        </button>
        <button onClick={() => edit(blank("note", today))}>
          <NotebookPen />
          Note
        </button>
        <button onClick={() => edit(blank("activity", today))}>
          <Plus />
          Activity
        </button>
      </div>
    </div>
  );
}
export function Habits({ items, today, edit, put, help }: DailyProps) {
  const habits = items.filter((x) => x.kind === "habit");
  const [end, change] = useState(today);
  const days = Array.from({ length: 7 }, (_, i) => shift(end, i - 6));
  return (
    <>
      <div className="flex wrap">
        <button
          aria-label="Previous seven days"
          onClick={() => change(shift(end, -7))}
        >
          <ChevronLeft />
        </button>
        <button onClick={() => change(today)}>
          {displayDate(days[0], { month: "short", day: "numeric" })} –{" "}
          {displayDate(end, { month: "short", day: "numeric" })}
        </button>
        <button
          aria-label="Next seven days"
          disabled={end >= today}
          onClick={() => change(shift(end, 7))}
        >
          <ChevronRight />
        </button>
        <span className="grow" />
        <button className="primary" onClick={() => edit(blank("habit", today))}>
          <Plus />
          New habit
        </button>
      </div>
      <div className="habitGrid">
        <small>Daily</small>
        {days.map((date) => (
          <small key={date} className={date === today ? "mint" : ""}>
            {displayDate(date, { weekday: "narrow" })}
            <br />
            {date.slice(-2)}
          </small>
        ))}
        {habits.map((h) => (
          <div className="habitLine" key={h.id}>
            <button onClick={() => edit(h)}>
              {h.title}
              <small>
                {days.filter((d) => h.data.days?.includes(d)).length} / 7
              </small>
            </button>
            {days.map((d) => (
              <button
                key={d}
                disabled={d < h.date}
                aria-label={h.title + " " + d}
                aria-pressed={!!h.data.days?.includes(d)}
                onClick={() =>
                  put(changeDay(h, d)).catch((e) => help(String(e)))
                }
              >
                {h.data.days?.includes(d) ? <Check /> : "·"}
              </button>
            ))}
          </div>
        ))}
      </div>
      {!habits.length && (
        <div className="empty">
          <Target />
          <h3>What would you like to repeat?</h3>
          <p>Choose a starting point or create your own habit.</p>
          <div className="flex wrap">
            {["Play guitar", "Take a walk", "Study trading"].map((title) => (
              <button
                key={title}
                className="secondary"
                onClick={() => edit({ ...blank("habit", today), title })}
              >
                <Plus />
                {title}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
export function Writing({
  items,
  today,
  query,
  edit,
  go,
  journal,
}: { journal: boolean } & DailyProps) {
  const [date, set] = useState(today);
  const entries = items
    .filter((x) => x.kind === (journal ? "journal" : "note"))
    .sort(byDate);
  const current = entries.find((x) => x.date === date) || newJournal(date);
  const shown = entries.filter((x) =>
    (x.title + " " + x.data.body + " " + x.date)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      {journal ? (
        <div className="daily writing">
          <div className="flex wrap">
            <input
              aria-label="Journal date"
              type="date"
              value={date}
              max={today}
              onChange={(e) => {
                if (e.target.value && e.target.value <= today)
                  set(e.target.value);
              }}
            />
            <button onClick={() => go("Settings")}>
              <Clock3 />
              Reminder
            </button>
          </div>
          <h2>
            {date === today ? "How did today feel?" : "How did you feel?"}
          </h2>
          <Mood
            value={current.data.mood}
            onChange={(mood) =>
              edit({ ...current, data: { ...current.data, mood } })
            }
          />
          <button className="secondary" onClick={() => edit(current)}>
            <SquarePen />
            {"id" in current ? "Edit entry" : "Write an entry"}
          </button>
        </div>
      ) : (
        <button className="primary" onClick={() => edit(blank("note", today))}>
          <Plus />
          New note
        </button>
      )}
      <div className="flex sectionTitle">
        <h2>{journal ? "Entries" : "All notes"}</h2>
        <small>{shown.length}</small>
      </div>
      <div className="noteGrid">
        {shown.map((x) => (
          <button className="note" key={x.id} onClick={() => edit(x)}>
            <small className="flex">
              {displayDate(x.date)}
              {!!x.data.media?.length && (
                <>
                  <Paperclip />
                  {x.data.media.length}
                </>
              )}
            </small>
            <h3>
              {x.data.mood
                ? faces[x.data.mood - 1] + " " + moods[x.data.mood - 1]
                : x.title}
            </h3>
            <p>{x.data.body}</p>
          </button>
        ))}
      </div>
      {!shown.length && (
        <div className="empty">
          <NotebookPen />
          <h3>
            {query
              ? "No matches"
              : journal
                ? "Your first check-in starts here"
                : "A place for your ideas"}
          </h3>
          <p>Write, record a voice memo or attach a photo.</p>
        </div>
      )}
    </>
  );
}
export function ActivityLog({ items, today, edit }: DailyProps) {
  const [date, select] = useState(today);
  const rows = items
    .filter((x) => ["activity", "focus"].includes(x.kind) && x.date === date)
    .sort((a, b) => (b.data.time || "").localeCompare(a.data.time || ""));
  return (
    <>
      <div className="flex wrap">
        <input
          aria-label="Activity date"
          type="date"
          value={date}
          onChange={(e) => select(e.target.value || today)}
        />
        <span className="grow" />
        <button
          className="primary"
          onClick={() => edit(blank("activity", date))}
        >
          <Plus />
          Log activity
        </button>
      </div>
      <div className="sectionTitle flex">
        <h2>Recorded time</h2>
        <small>
          {minutes(rows.reduce((s, x) => s + (x.data.minutes || 0), 0))}
        </small>
      </div>
      {rows.map((t) => (
        <button className="log" key={t.id} onClick={() => edit(t)}>
          {t.kind === "focus" ? <Timer /> : <Activity />}
          <small>{t.data.time}</small>
          <span>{t.title}</span>
          <small>{t.data.list}</small>
          <small>{minutes(t.data.minutes || 0)}</small>
        </button>
      ))}
      {!rows.length && (
        <div className="empty">
          <HeartPulse />
          <h3>No time logged</h3>
          <p>Log a walk, a meeting or a finished focus session.</p>
        </div>
      )}
      <p className="caption">
        Manual and focus sessions are added together. Overlapping times count
        separately.
      </p>
      <Attention date={date} />
    </>
  );
}
export function Settings({ today, items, telegram, put, help }: DailyProps) {
  const base = preference(items, today);
  const [sound, setSound] = useState(
    localStorage.getItem("tempo-chime") === "on",
  );
  const [reminder, remind] = useState(base.data.reminder || ""),
    [breaks, interval] = useState(String(base.data.breakMinutes ?? 90));
  return (
    <div className="settings">
      <form
        className="box"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await put({
              ...base,
              date: today,
              data: { ...base.data, reminder, breakMinutes: Number(breaks) },
            });
            help("Preferences saved");
          } catch (e) {
            help(String(e));
          }
        }}
      >
        <h2>
          <Settings2 />
          Daily rhythm
        </h2>
        <label>
          <span className="flex">
            <input
              type="checkbox"
              checked={sound}
              onChange={(e) => {
                const on = e.target.checked;
                setSound(on);
                localStorage.setItem("tempo-chime", on ? "on" : "off");
                if (on)
                  void chime().then((ok) => {
                    if (!ok) help("Audio is unavailable in this browser");
                  });
              }}
            />
            Task reminder sound on this device
          </span>
          <small>
            Plays a preview when enabled. Keep Tempo open for alerts. Connected
            Telegram also receives task reminders.
          </small>
        </label>
        <label>
          Journal reminder · app and connected Telegram
          <input
            type="time"
            value={reminder}
            onChange={(e) => remind(e.target.value)}
          />
        </label>
        <div className="flex">
          <button
            type="button"
            className="secondary"
            onClick={() => remind("22:00")}
          >
            Set 22:00
          </button>
          <button type="button" onClick={() => remind("")}>
            Turn off
          </button>
        </div>
        <label>
          Suggest a break after this many focus minutes
          <input
            type="number"
            min="1"
            required
            max="1440"
            value={breaks}
            onChange={(e) => interval(e.target.value)}
          />
        </label>
        <button className="primary">Save preferences</button>
      </form>
      <article className="box">
        <h2>
          <Send />
          Telegram <small>{telegram ? "Configured" : "Not configured"}</small>
        </h2>
        <p>
          Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID on your server, then
          restart Tempo. Reminders use the server’s time zone. The bot can read
          task titles in the configured chat.
        </p>
        <code>
          /add Buy coffee
          <br />
          /list Work
          <br />
          /done 12
        </code>
      </article>
      <article className="box">
        <h2>
          <Terminal />
          Agent access
        </h2>
        <p>
          Run the CLI against the same database. Use the summary for scheduled
          reviews without journal text or task names.
        </p>
        <code>
          tempo summary {today}
          <br />
          tempo list task
        </code>
      </article>
    </div>
  );
}
export function Sidebar({
  items,
  today,
  go,
  edit,
  put,
  help,
  start,
}: DailyProps & { start: (id?: number) => void }) {
  const current = items.filter((x) => x.date === today),
    logs = current.filter((x) => ["activity", "focus"].includes(x.kind)),
    tasks = current.filter((x) => x.kind === "task");
  const total = (kind: string) =>
      logs
        .filter((x) => x.kind === kind)
        .reduce((n, x) => n + (x.data.minutes || 0), 0),
    focus = total("focus"),
    manual = total("activity"),
    plan = tasks.reduce((n, x) => n + (x.data.minutes || 0), 0);
  const habits = items.filter((x) => x.kind === "habit"),
    planned = tasks
      .filter((t) => !t.data.done && t.data.time && t.data.time >= timeNow())
      .sort((a, b) => a.data.time!.localeCompare(b.data.time!));
  return (
    <aside className="review">
      <div className="flex">
        <h2>Day overview</h2>
        <span className="grow" />
        <button aria-label="Open insights" onClick={() => go("Insights")}>
          <ArrowUpRight />
        </button>
      </div>
      <div className="count">
        {minutes(focus + manual)} <small>recorded today</small>
      </div>
      {[
        [plan, "Planned", "#aaa4ee"],
        [focus, "Focus", "#82dbbd"],
        [manual, "Manual", "#efa970"],
      ].map(([n, label, color]) => (
        <div className="measure" key={label}>
          <div className="flex">
            {label}
            <span className="grow" />
            {minutes(Number(n))}
          </div>
          <div>
            <div
              style={{
                width:
                  (100 * Number(n)) / Math.max(plan, focus, manual, 1) + "%",
                background: color,
              }}
            />
          </div>
        </div>
      ))}
      <button
        className="secondary full"
        onClick={() => edit(blank("activity", today))}
      >
        <Plus />
        Log activity
      </button>
      <div className="callout">
        <div className="flex">
          <Timer />
          Focus session
        </div>
        <p>{planned[0]?.title || "Pick one thing and give it 25 minutes."}</p>
        <button className="primary" onClick={() => start(planned[0]?.id)}>
          Open focus <ArrowUpRight />
        </button>
      </div>
      <div className="split">
        <div className="flex">
          <h3>Habits</h3>
          <span className="grow" />
          <button onClick={() => go("Habits")} aria-label="Open habits">
            <ArrowUpRight />
          </button>
        </div>
        {habits.map((x) => (
          <label className="flex dailyHabit" key={x.id}>
            <input
              type="checkbox"
              checked={!!x.data.days?.includes(today)}
              onChange={() =>
                put(changeDay(x, today)).catch((e) => help(String(e)))
              }
            />
            {x.title}
          </label>
        ))}
        {!habits.length && (
          <button onClick={() => edit(blank("habit", today))}>
            <Plus />
            Add a daily habit
          </button>
        )}
      </div>
      <div className="split">
        <button onClick={() => go("Calendar")}>
          <CalendarDays />
          Calendar <ArrowUpRight />
        </button>
      </div>
    </aside>
  );
}

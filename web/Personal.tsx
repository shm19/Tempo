import { listOptions } from "./EmojiPicker";
import { useAutosave, type SaveGuard } from "./Autosave";
import { DateTimePicker } from "./DateTimePicker";
import { Dropdown } from "./Dropdown";
import { priorityOptions } from "./Priority";
import { chime } from "./Reminder";
import { ActivityCheckInOptions } from "./ActivityCheckIn";
import { useState, useMemo, type ReactNode } from "react";
import {
  Activity,
  ArrowUpRight,
  BookHeart,
  CalendarDays,
  Clock3,
  HeartPulse,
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
  getLists,
  taskDefaults,
  changeDay,
  habitCount,
  habitDue,
  displayDate,
  faces,
  minutes,
  moods,
  journalFor,
  timeNow,
  type Draft,
  type Item,
  type Props,
} from "./model";
export type DailyProps = Props & {
  go: (x: string) => void;
  telegram: boolean;
  help: (s: string, error?: boolean) => void;
  query: string;
};
export function blank(kind: "activity" | "habit", date: string): Draft {
  return {
    kind,
    date,
    title: "",
    data:
      kind === "activity"
        ? { time: timeNow(), minutes: 30, list: "Inbox" }
        : { days: [] },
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
  const journal = journalFor(items, today);
  const habits = items.filter((x) => x.kind === "habit" && habitDue(x, today));
  return (
    <div className="daily">
      <div className="flex wrap">
        <button onClick={() => edit(journal)}>
          <BookHeart />
          {"id" in journal ? "Today’s journal" : "How are you feeling?"}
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
        <button onClick={() => edit(blank("activity", today))}>
          <Plus />
          Activity
        </button>
      </div>
    </div>
  );
}
export { Habits } from "./Habits";
export function Writing({
  items,
  today,
  query,
  edit,
  details,
  active,
}: { details?: ReactNode; active?: number } & DailyProps) {
  const [chosen, set] = useState("");
  const date = chosen || today;
  const current = journalFor(items, date);
  const matches = (x: Item) =>
    (
      x.title +
      " " +
      (x.data.body || "") +
      " " +
      x.date +
      " " +
      (moods[(x.data.mood || 0) - 1] || "")
    )
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  const entries = items
    .filter((x) => x.kind === "journal" && matches(x))
    .sort(byDate);
  const notes = items
    .filter((x) => x.kind === "note" && matches(x))
    .sort(byDate);
  function row(x: Item) {
    return (
      <button
        className="libraryRow"
        aria-current={active === x.id}
        key={x.id}
        onClick={() => edit(x)}
      >
        <small className="flex">
          {displayDate(x.date)}
          {x.data.mood && (
            <span aria-label={moods[x.data.mood - 1]}>
              {faces[x.data.mood - 1]}
            </span>
          )}
          {!!x.data.media?.length && (
            <>
              <Paperclip />
              {x.data.media.length}
            </>
          )}
        </small>
        <h3>{x.title || "Journal"}</h3>
        <p>{x.data.body}</p>
      </button>
    );
  }
  return (
    <div className={"workspaceSplit library" + (details ? " editing" : "")}>
      <section className="libraryList">
        <div className="flex wrap">
          <h2 className="grow">
            Entries <small>{entries.length}</small>
          </h2>
          <button className="primary" onClick={() => edit(current)}>
            <SquarePen />
            {"id" in current ? "Open entry" : "New entry"}
          </button>
        </div>
        <div className="entryDay">
          <DateTimePicker
            kind="date"
            label="Journal date"
            value={date}
            onChange={set}
            max={today}
          />
        </div>
        <div className="libraryRows">{entries.map(row)}</div>
        {!entries.length && <p>{query ? "No matches" : "No entries yet"}</p>}
        {notes.length > 0 && (
          <details
            className="earlierNotes"
            open={!!query || notes.some((x) => x.id === active)}
          >
            <summary>Earlier notes ({notes.length})</summary>
            <div className="libraryRows">{notes.map(row)}</div>
          </details>
        )}
      </section>
      <div className="writingDetail">
        {details || (
          <div className="libraryEmpty">
            <BookHeart />
            <h2>Select a journal entry</h2>
            <small>Write, record a voice memo or attach a photo.</small>
          </div>
        )}
      </div>
    </div>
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
        <DateTimePicker
          kind="date"
          label="Activity date"
          value={date}
          onChange={select}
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
      <ActivityCheckInOptions edit={edit} />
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
    </>
  );
}
export function Settings({
  today,
  items,
  telegram,
  put,
  help,
  guard,
}: DailyProps & { guard?: SaveGuard }) {
  const base = preference(items, today);
  const [sound, setSound] = useState(
    localStorage.getItem("tempo-chime") === "on",
  );
  const [reminder, remind] = useState(base.data.reminder || ""),
    [breaks, interval] = useState(String(base.data.breakMinutes ?? 90));
  const [journalTemplate, template] = useState(base.data.journalTemplate ?? "");
  const [defaults, changeDefaults] = useState(() => taskDefaults(items));
  const revision = useMemo(
    () => ({ reminder, breaks, defaults, journalTemplate }),
    [reminder, breaks, defaults, journalTemplate],
  );
  const auto = useAutosave({
    revision,
    guard,
    initial: "id" in base ? base : undefined,
    validate: () =>
      Number.isInteger(+breaks) && +breaks >= 1 && +breaks <= 1440
        ? ""
        : "Choose 1 to 1440 minutes.",
    write: (previous) => {
      const current =
        previous &&
        (!("id" in base) || (previous.version ?? 0) > (base.version ?? 0))
          ? previous
          : base;
      return put({
        ...current,
        date: today,
        data: {
          ...current.data,
          ...defaults,
          journalTemplate,
          reminder,
          breakMinutes: Number(breaks),
        },
      });
    },
  });
  return (
    <div className="settings">
      <form
        className="box"
        onSubmit={(e) => {
          e.preventDefault();
          void auto.flush();
        }}
      >
        <h2>
          <Settings2 />
          Task defaults
        </h2>
        <div className="taskDefaults">
          <div className="dtField">
            Priority
            <Dropdown
              label="Default priority"
              value={String(defaults.defaultPriority)}
              options={priorityOptions}
              onChange={(value) =>
                changeDefaults({ ...defaults, defaultPriority: Number(value) })
              }
            />
          </div>
          <div className="dtField">
            Scheduled date
            <Dropdown
              label="Default date"
              value={defaults.defaultDate}
              options={[
                { value: "none", label: "No date" },
                { value: "today", label: "Today" },
                { value: "tomorrow", label: "Tomorrow" },
                { value: "nextWeek", label: "In 7 days" },
              ]}
              onChange={(defaultDate) =>
                changeDefaults({ ...defaults, defaultDate })
              }
            />
          </div>
          <div className="dtField">
            List
            <Dropdown
              label="Default list"
              value={defaults.defaultList}
              options={listOptions(getLists(items))}
              onChange={(defaultList) =>
                changeDefaults({ ...defaults, defaultList })
              }
            />
          </div>
        </div>
        <small>
          New tasks use these defaults unless you choose another value, type a
          date or add a task inside a list.
        </small>
        <h2>
          <Clock3 />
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
                    if (!ok) help("Audio is unavailable in this browser", true);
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
          Journal template
          <textarea
            aria-label="Journal template"
            rows={5}
            value={journalTemplate}
            placeholder={
              "What went well today?\n\nWhat would I change tomorrow?"
            }
            onChange={(e) => template(e.target.value)}
          />
          <small>
            New entries start with this text. Leave it blank to start with an
            empty page.
          </small>
        </label>
        <div className="dtField">
          Journal reminder · app and connected Telegram
          <DateTimePicker
            kind="time"
            label="Journal reminder"
            value={reminder}
            onChange={remind}
            clearable
          />
        </div>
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
        {auto.indicator()}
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
  const habits = items.filter((x) => x.kind === "habit" && habitDue(x, today)),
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
                put(changeDay(x, today)).catch((e) => help(String(e), true))
              }
            />
            {x.data.icon} {x.title}{" "}
            {(x.data.goal || 1) > 1 && (
              <small>
                {habitCount(x, today)}/{x.data.goal}
              </small>
            )}
          </label>
        ))}
        {!habits.length && (
          <button onClick={() => edit(blank("habit", today))}>
            <Plus />
            Add a habit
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

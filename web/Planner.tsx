import { TaskTitle } from "./EmojiPicker";
import {
  clockAt,
  startOf,
  spanOf,
  minuteOf,
  packDay,
  resizeTask,
  type Edge,
} from "./calendarLayout";
import { useConfirm } from "./Feedback";
import { Alert } from "./Feedback";
import { DateTimePicker } from "./DateTimePicker";
import { Dropdown } from "./Dropdown";
import { PriorityFlag, priorityNames } from "./Priority";
import { useEffect, useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Target,
} from "lucide-react";
import {
  dayKey,
  habitDue,
  getLists,
  newTask,
  shift,
  faces,
  moods,
  reschedule,
  type Item,
  type Props,
} from "./model";
import "./Planner.css";
import "./Split.css";

const local = (iso: string) => new Date(iso + "T12:00:00");
const pretty = (
  iso: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) => local(iso).toLocaleDateString("en-US", options);
const weekStart = (iso: string) => shift(iso, -((local(iso).getDay() + 6) % 7));
const range = (start: string, length: number) =>
  Array.from({ length }, (_, index) => shift(start, index));
const mins = (n: number) =>
  n < 60
    ? n + "m"
    : Math.floor(n / 60) + "h" + (n % 60 ? " " + (n % 60) + "m" : "");
const pad = (n: number) => String(n).padStart(2, "0");
const recorded = (item: Item) =>
  item.kind === "activity" || item.kind === "focus";
const byTime = (a: Item, b: Item) =>
  (a.data.time || "").localeCompare(b.data.time || "");
const fmtClock = (ms: number) =>
  pad(Math.floor(Math.ceil(ms / 1000) / 60)) +
  ":" +
  pad(Math.ceil(ms / 1000) % 60);

export function Calendar({
  items,
  today,
  edit,
  put,
  menuButton,
}: Props & { menuButton?: React.ReactNode }) {
  const [cursor, setCursor] = useState(today);
  const [view, setView] = useState<"Day" | "Week" | "Month">("Week");
  const [drag, setDrag] = useState<number>();
  const [error, setError] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const [height, measure] = useState(960);
  const [more, expand] = useState<Item[]>([]);
  const listNames = getLists(items);
  useEffect(() => {
    if (!grid.current || !window.ResizeObserver) return;
    const observer = new ResizeObserver((entries) =>
      measure(entries[0].contentRect.height),
    );
    observer.observe(grid.current);
    return () => observer.disconnect();
  }, []);
  const monthRows = Math.max(0, Math.floor(((height - 28) / 6 - 30) / 22));
  const month = cursor.slice(0, 7);
  const monthStart = month + "-01";
  const week = view === "Week",
    day = view === "Day";
  const start = day ? cursor : week ? weekStart(cursor) : weekStart(monthStart);
  const dates = range(start, day ? 1 : week ? 7 : 42);
  const visible = items
    .filter((t) => dates.includes(t.date) && (t.kind === "task" || recorded(t)))
    .sort(byTime);
  const anytime = visible.filter(
    (t) => !t.data.time && t.kind === "task" && !t.data.done,
  );
  const scheduled = visible.filter((t) => t.data.time || recorded(t));
  const advance = (sign: number) => {
    if (week || day) setCursor(shift(cursor, sign * (week ? 7 : 1)));
    else {
      const date = local(monthStart);
      date.setMonth(date.getMonth() + sign);
      setCursor(dayKey(date));
    }
  };
  const goDay = (d: string) => {
    setCursor(d);
    setView("Day");
  };
  const add = (date: string, time?: string) => {
    const task = newTask(items, today);
    task.date = date;
    if (time) task.data.time = time;
    edit(task);
  };
  const first = Math.min(
    8,
    ...scheduled.map((x) => Math.floor(startOf(x) / 60)),
  );
  const last = Math.min(
    24,
    Math.max(
      22,
      ...scheduled.map((x) => Math.ceil((startOf(x) + spanOf(x)) / 60)),
    ),
  );
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const hourHeight = Math.max(1, (height - 28) / hours.length);
  const minimum = (18 * 60) / hourHeight;
  const positions = new Map(
    dates.flatMap((d) => [
      ...packDay(
        scheduled.filter((t) => t.date === d),
        minimum,
      ),
    ]),
  );
  const [preview, showPreview] = useState<Item>();
  const grabbedY = useRef<number | undefined>(undefined);
  const resizing = useRef<{ y: number; item: Item; edge: Edge } | undefined>(
    undefined,
  );
  function finishDrag() {
    setDrag(undefined);
    showPreview(undefined);
    resizing.current = undefined;
  }
  async function commit(item: Item) {
    finishDrag();
    setError("");
    try {
      await put(item);
    } catch {
      setError("Could not reschedule. Try again.");
    }
  }
  function destination(e: React.DragEvent, date: string, time?: string) {
    const item = items.find((t) => t.id === drag && t.kind === "task");
    if (!item) return;
    if (time) {
      const rect = e.currentTarget.getBoundingClientRect();
      const timed =
        grabbedY.current !== undefined && Number.isFinite(e.clientY);
      const origin = timed ? startOf(item) : minuteOf(time);
      const pixels = e.clientY - (timed ? grabbedY.current! : rect.top);
      const delta =
        rect.height && Number.isFinite(pixels)
          ? 5 * Math.round((pixels * 12) / rect.height)
          : 0;
      time = clockAt(
        Math.max(first * 60, Math.min(last * 60 - 1, origin + delta)),
      );
    }
    return reschedule({
      ...item,
      date,
      data: {
        ...item.data,
        ...(date !== item.date ? { monthDay: undefined } : {}),
        ...(time ? { time } : {}),
      },
    });
  }
  const dropZone = (date: string, time?: string) => ({
    onDragOver: (e: React.DragEvent) => {
      const next = destination(e, date, time);
      if (!next) return;
      e.preventDefault();
      if (
        time &&
        (preview?.date !== date || preview.data.time !== next.data.time)
      )
        showPreview(next);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      const next = destination(e, date, time);
      if (next) void commit(next);
    },
  });
  function handles(t: Item) {
    return (["start", "end"] as const).map((edge) => {
      function resized(y: number) {
        const active = resizing.current;
        if (!active) return;
        const delta = 5 * Math.round(((y - active.y) * 12) / hourHeight);
        if (!delta) return;
        return resizeTask(active.item, active.edge, delta);
      }
      return (
        <button
          type="button"
          key={edge}
          className={"calEdge " + edge}
          aria-label={"Resize " + edge + " of " + t.title}
          title={"Drag to change " + edge + " · ↑ ↓ 5 min"}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            resizing.current = { y: e.clientY, item: t, edge };
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId))
              showPreview(resized(e.clientY));
          }}
          onPointerUp={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const next = resized(e.clientY);
            if (next) void commit(next);
            else finishDrag();
          }}
          onPointerCancel={finishDrag}
          onKeyDown={(e) => {
            if (e.key === "Escape") finishDrag();
            if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            e.preventDefault();
            void commit(resizeTask(t, edge, e.key === "ArrowDown" ? 5 : -5));
          }}
        />
      );
    });
  }
  function rect(item: Item, h: number, ghost = false) {
    const { lane, columns } =
      ghost && !resizing.current
        ? { lane: 0, columns: 1 }
        : (positions.get(item.id) ?? { lane: 0, columns: 1 });
    const start = startOf(item);
    return {
      top: ((Math.min(start, last * 60 - minimum) - h * 60) / 60) * 100 + "%",
      height:
        "max(18px, calc(" +
        (Math.min(spanOf(item), last * 60 - start) / 60) * 100 +
        "% - 2px))",
      left: "calc(" + (100 * lane) / columns + "% + 2px)",
      width: "calc(" + 100 / columns + "% - 4px)",
    };
  }
  function block(t: Item, slot?: { hour: number }) {
    const {
      data: { time, done, minutes, list },
    } = t;
    const label = [
      day ? "" : pretty(t.date),
      time,
      minutes ? mins(minutes) : "",
      list,
      t.data.priority ? priorityNames[t.data.priority] + " priority" : "",
      t.title,
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      <div
        key={t.id}
        style={slot ? rect(t, slot.hour) : undefined}
        data-moving={preview?.id === t.id}
        className={
          "calEntry " +
          (done ? "calFinished " : "") +
          (t.kind === "task"
            ? "tint" + (listNames.indexOf(list || "Inbox") % 5)
            : "")
        }
      >
        {t.kind === "task" && (
          <input
            type="checkbox"
            checked={!!done}
            aria-label={"Complete " + t.title}
            onChange={() =>
              put({ ...t, data: { ...t.data, done: !done } }).catch((e) =>
                setError(String(e)),
              )
            }
          />
        )}
        <button
          type="button"
          title={label}
          aria-label={label}
          key={t.id}
          className={"pl-event pl-" + t.kind + (done ? " pl-done" : "")}
          onClick={() => {
            expand([]);
            edit(t);
          }}
          draggable={t.kind === "task"}
          onDragStart={(e) => {
            e.dataTransfer.setData("text/plain", String(t.id));
            const node = e.currentTarget.parentElement!;
            const box = node.getBoundingClientRect();
            grabbedY.current = slot && box.height ? e.clientY : undefined;
            e.dataTransfer.setDragImage?.(
              node,
              e.clientX - box.left,
              e.clientY - box.top,
            );
            setDrag(t.id);
          }}
          onDragEnd={finishDrag}
        >
          {(time || week) && (
            <small>
              {time || pretty(t.date, { weekday: "short" })}
              {day && time && minutes
                ? "–" + clockAt(startOf(t) + minutes) + " · " + mins(minutes)
                : ""}
            </small>
          )}
          <span>
            {!!t.data.priority && <PriorityFlag level={t.data.priority} />}
            <TaskTitle item={t} />
          </span>
        </button>
        {slot && t.kind === "task" && handles(t)}
      </div>
    );
  }
  const heading = day
    ? pretty(cursor, {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : week
      ? pretty(start) +
        " – " +
        pretty(dates[6], { month: "short", day: "numeric", year: "numeric" })
      : pretty(cursor, { month: "long", year: "numeric" });
  return (
    <div className="pl calendarGrid">
      <h1 className="calTitle">Calendar</h1>
      {more.length > 0 && (
        <Overflow
          entries={more
            .map((t) => items.find((x) => x.id === t.id))
            .filter((x): x is Item => !!x)
            .map((t) => block(t))}
          close={() => expand([])}
        />
      )}
      <div className="pl-tools calTools">
        {menuButton}
        <h2>{heading}</h2>
        <div className="pl-line">
          <button
            className="secondary"
            aria-label="Previous period"
            onClick={() => advance(-1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button className="secondary" onClick={() => setCursor(today)}>
            Today
          </button>
          <button
            className="secondary"
            aria-label="Next period"
            onClick={() => advance(1)}
          >
            <ChevronRight size={16} />
          </button>
          <DateTimePicker
            kind="date"
            label="Go to date"
            value={cursor}
            onChange={setCursor}
          />
        </div>
        <div className="pl-tabs">
          {(["Day", "Week", "Month"] as const).map((v) => (
            <button
              key={v}
              aria-pressed={v === view}
              onClick={() => setView(v)}
            >
              {v}
            </button>
          ))}
        </div>

        <button
          className="primary"
          aria-label="New task"
          onClick={() => add(cursor)}
        >
          <Plus size={16} /> <span>Task</span>
        </button>
      </div>
      {error && <Alert error>{error}</Alert>}
      {(day || week) && (
        <div className="pl-shelf">
          <strong>Unscheduled · {anytime.length}</strong>
          {anytime.length ? (
            <>
              {anytime.slice(0, 1).map((t) => block(t))}
              {anytime.length > 1 && (
                <button onClick={() => expand(anytime)}>
                  +{anytime.length - 1} more
                </button>
              )}
            </>
          ) : (
            <small>Tasks without a start time appear here.</small>
          )}
        </div>
      )}
      <div className="pl-key">
        <span>Tasks by list</span>
        <span>Focus</span>
        <span>Activity</span>
      </div>
      <div ref={grid} className="pl-scroll">
        {day || week ? (
          <div
            style={{
              gridTemplateRows:
                "28px repeat(" + hours.length + ",minmax(0,1fr))",
            }}
            className={"pl-schedule " + (day ? "pl-day" : "")}
          >
            <div className="pl-line">
              <Clock3 size={14} />
            </div>
            {dates.map((d) => (
              <button
                key={d}
                className={"pl-date " + (today === d ? "is-today" : "")}
                onClick={() => goDay(d)}
              >
                {pretty(d, { weekday: "short" })} {local(d).getDate()}
              </button>
            ))}
            {hours.map((h) => (
              <div key={h} className="pl-hour">
                <small>{pad(h)}:00</small>
                {dates.map((d) => {
                  const time = pad(h) + ":00";
                  return (
                    <div className="pl-slot" key={d} {...dropZone(d, time)}>
                      <button
                        aria-label={"New task " + d + " " + time}
                        onClick={() => add(d, time)}
                      >
                        <Plus size={14} />
                      </button>
                      {scheduled
                        .filter(
                          (t) =>
                            t.date === d && Math.floor(startOf(t) / 60) === h,
                        )
                        .map((t) => block(t, { hour: h }))}
                      {preview?.date === d &&
                        Math.floor(startOf(preview) / 60) === h && (
                          <div
                            className="calPreview"
                            style={rect(preview, h, true)}
                          >
                            {preview.data.time}
                            {preview.data.minutes
                              ? "–" +
                                clockAt(startOf(preview) + spanOf(preview)) +
                                " · " +
                                mins(spanOf(preview))
                              : ""}{" "}
                            · {preview.title}
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <div className="pl-month">
            {dates.slice(0, 7).map((d) => (
              <small key={d}>{pretty(d, { weekday: "short" })}</small>
            ))}
            {dates.map((d) => {
              const entries = visible.filter((t) => t.date === d);
              const limit =
                entries.length > monthRows
                  ? Math.max(0, monthRows - 1)
                  : monthRows;
              return (
                <div
                  key={d}
                  className={d.startsWith(month) ? "" : "pl-outer"}
                  {...dropZone(d)}
                >
                  <button
                    className={"pl-date " + (today === d ? "is-today" : "")}
                    aria-label={"Open " + d}
                    onClick={() => goDay(d)}
                  >
                    {local(d).getDate()}
                  </button>
                  {entries.slice(0, limit).map((t) => block(t))}
                  {entries.length > limit && (
                    <button
                      className="calMore"
                      aria-label={
                        "Show " + (entries.length - limit) + " more on " + d
                      }
                      onClick={() => expand(entries)}
                    >
                      +{entries.length - limit} <span>more</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function Overflow({
  entries,
  close,
}: {
  entries: React.ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="calOverflow"
      ref={ref}
      aria-label="Calendar entries"
      onCancel={close}
    >
      <div className="pl-tools">
        <h3>Calendar entries</h3>
        <button onClick={close}>Close</button>
      </div>
      {entries}
    </dialog>
  );
}
type Session = {
  start: number;
  task?: number;
  duration: number;
  remaining: number;
  since: number | null;
};
const timerKey = "tempo.timer.v1";
function readTimer(): Session | null {
  try {
    const obj = JSON.parse(localStorage.getItem(timerKey) || "null");
    if (
      !obj ||
      !Number.isSafeInteger(obj.start) ||
      !Number.isSafeInteger(obj.duration) ||
      obj.duration < 60000 ||
      obj.duration > 14400000 ||
      !Number.isFinite(obj.remaining) ||
      obj.remaining < 0 ||
      obj.remaining > obj.duration ||
      (obj.since !== null && !Number.isSafeInteger(obj.since))
    )
      return null;
    return obj;
  } catch {
    return null;
  }
}
const timeLeft = (s: Session, now: number) =>
  Math.max(
    0,
    s.remaining - (s.since === null ? 0 : Math.max(0, now - s.since)),
  );
function useTimer() {
  const [session, setSession] = useState(readTimer);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const sync = () => {
      setSession(readTimer());
      setNow(Date.now());
    };
    window.addEventListener("tempo-timer", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("tempo-timer", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const running =
    !!session && session.since !== null && timeLeft(session, now) > 0;
  useEffect(() => {
    if (!running) return;
    const tick = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(tick);
  }, [running]);
  const save = (next: Session | null) => {
    if (next) localStorage.setItem(timerKey, JSON.stringify(next));
    else localStorage.removeItem(timerKey);
    window.dispatchEvent(new Event("tempo-timer"));
  };
  return { session, left: session ? timeLeft(session, now) : 0, save };
}
export function useFocusClock() {
  const { session, left } = useTimer();
  return !session
    ? ""
    : left === 0
      ? "Done"
      : session.since === null
        ? "Paused"
        : fmtClock(left);
}
export function Focus({ items, edit, put, today, focusId }: Props) {
  const ask = useConfirm();
  const { session, left, save } = useTimer();
  const [duration, setDuration] = useState("25");
  const [choice, setChoice] = useState(focusId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selected = session ? session.task : choice;
  const task = items.find((t) => t.kind === "task" && t.id === selected);
  const complete = !!session && left === 0;
  const paused = session?.since === null;
  const minutes = Number(duration);
  const valid = Number.isInteger(minutes) && minutes >= 1 && minutes <= 240;
  const total = session?.duration ?? (valid ? minutes * 60000 : 0);
  const history = items
    .filter((x) => x.kind === "focus")
    .sort((a, b) => b.date.localeCompare(a.date) || byTime(b, a));
  const groups = new Map<string, Item[]>();
  for (const x of history) {
    if (!groups.has(x.date)) groups.set(x.date, []);
    groups.get(x.date)!.push(x);
  }
  const done = groups.get(today) || [];
  const durationOf = (records: Item[]) =>
    mins(records.reduce((n, x) => n + (x.data.minutes || 0), 0));
  const summary = [
    ["Today's sessions", done.length],
    ["Today's focus", durationOf(done)],
    ["Total sessions", history.length],
    ["Total focus time", durationOf(history)],
  ];
  const threshold =
    items.find((x) => x.kind === "settings")?.data.breakMinutes ?? 90;
  const elapsed = session ? total - left : 0;
  const log = async () => {
    if (!session || busy) return;
    const actual = timeLeft(session, Date.now());
    const amount = Math.floor((session.duration - actual) / 60000);
    if (amount < 1) return;
    const start = new Date(session.start);
    save({ ...session, since: null, remaining: actual });
    setBusy(true);
    setError("");
    try {
      await put({
        kind: "focus",
        title: task?.title || "Focus session",
        date: dayKey(start),
        data: {
          minutes: amount,
          time: pad(start.getHours()) + ":" + pad(start.getMinutes()),
          ...(task ? { taskId: task.id, list: task.data.list } : {}),
        },
      });
      setNotice(
        mins(amount) +
          " saved · " +
          (threshold > 0 && amount >= threshold
            ? "Time for a break."
            : "Session complete."),
      );
      save(null);
    } catch {
      setError("Session paused. Save again when connected.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="pl workspaceSplit">
      <div className="pl-card pl-focus-box">
        <label>
          Focus on
          <Dropdown
            label="Focus on"
            value={String(task?.id ?? "")}
            disabled={!!session}
            onChange={(value) => setChoice(Number(value) || undefined)}
            options={[
              { label: "Open focus", value: "" },
              ...items
                .filter(
                  (x) =>
                    x.kind === "task" && (!x.data.done || x.id === selected),
                )
                .map((t) => ({
                  value: String(t.id),
                  label: t.data.list + " · " + t.title,
                })),
            ]}
          />
        </label>
        <div
          className="pl-ring"
          style={{
            background:
              "conic-gradient(var(--mint) " +
              (total ? (elapsed / total) * 100 : 0) +
              "%, var(--line) 0)",
          }}
        >
          <div>
            <span role="timer">{fmtClock(session ? left : total)}</span>
            <small>
              {complete
                ? "Complete"
                : paused
                  ? "Paused"
                  : session
                    ? "Focusing"
                    : "Ready"}
            </small>
          </div>
        </div>
        {!session ? (
          <>
            <div className="pl-line">
              {[25, 45].map((n) => (
                <button
                  className="secondary"
                  key={n}
                  aria-pressed={minutes === n}
                  onClick={() => setDuration(String(n))}
                >
                  {n} min
                </button>
              ))}
              <input
                type="number"
                aria-label="Custom minutes"
                min="1"
                max="240"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>
            <button
              className="primary"
              disabled={!valid}
              onClick={() => {
                const now = Date.now();
                setNotice("");
                setError("");
                save({
                  duration: total,
                  remaining: total,
                  task: task?.id,
                  start: now,
                  since: now,
                });
              }}
            >
              <Play size={16} />
              Start focus
            </button>
            {!valid && <small>Enter 1 to 240 whole minutes.</small>}
          </>
        ) : (
          <>
            <div className="pl-line">
              {!complete && (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    save({
                      ...session,
                      since: paused ? Date.now() : null,
                      remaining: timeLeft(session, Date.now()),
                    })
                  }
                >
                  {paused ? <Play size={16} /> : <Pause size={16} />}
                  {paused ? "Resume" : "Pause"}
                </button>
              )}
              <button
                className={complete ? "primary" : "secondary"}
                disabled={busy || elapsed < 60000}
                onClick={log}
              >
                {complete ? "Save session" : "Finish & save"}
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => {
                  ask({
                    action: "Discard",
                    title: "Discard this session?",
                    description: "Your unsaved focus time will be lost.",
                    accept: () => {
                      save(null);
                      setError("");
                    },
                  });
                }}
              >
                <RotateCcw size={16} /> Discard
              </button>
            </div>
            <small>
              {threshold > 0 && elapsed >= threshold * 60000
                ? "Time for a break. Stretch or take a short walk."
                : elapsed < 60000
                  ? "Save after one full minute."
                  : "Logged in whole minutes. Pauses excluded."}
            </small>
          </>
        )}
        {notice && <div role="status">{notice}</div>}
        {error && <Alert error>{error}</Alert>}
      </div>
      <aside className="focusHistory">
        <h2>Overview</h2>
        <div className="focusTotals">
          {summary.map(([label, n]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{n}</strong>
            </div>
          ))}
        </div>
        <div className="pl-tools">
          <h2>Focus record</h2>
          <button
            aria-label="Add focus record"
            onClick={() =>
              edit({
                kind: "focus",
                title: "Focus session",
                date: today,
                data: {
                  time: new Date().toTimeString().slice(0, 5),
                  minutes: 25,
                  list: "Inbox",
                },
              })
            }
          >
            <Plus />
          </button>
        </div>
        {!history.length && <small>Saved focus sessions appear here.</small>}
        {Array.from(groups, ([date, records]) => (
          <section key={date}>
            <h3>
              {date === today
                ? "Today"
                : pretty(date, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
            </h3>
            {records.map((x) => (
              <button
                className="focusRecord"
                key={x.id}
                onClick={() => edit(x)}
              >
                <Clock3 />
                <small>{x.data.time}</small>
                <small>{mins(x.data.minutes || 0)}</small>
                <strong>{x.title}</strong>
              </button>
            ))}
          </section>
        ))}
      </aside>
    </div>
  );
}

export function summarize(items: Item[], end: string) {
  const dates = range(shift(end, -6), 7);
  const period = items.filter((x) => dates.includes(x.date));
  const tasks = period.filter((x) => x.kind === "task");
  const habits = items.filter((x) => x.kind === "habit");
  const sum = (events: Item[]) =>
    events.reduce((n, x) => n + (x.data.minutes ?? 0), 0);
  const days = dates.map((date) => {
    const daily = period.filter((x) => x.date === date);
    return {
      date,
      planned: sum(daily.filter((x) => x.kind === "task")),
      actual: sum(daily.filter(recorded)),
      mood: daily.find((x) => x.kind === "journal")?.data.mood,
      checks: habits.filter((x) => x.data.days?.includes(date)).length,
      possible: habits.filter((x) => habitDue(x, date)).length,
    };
  });
  const total = days.reduce((n, d) => n + d.possible, 0);
  const checks = days.reduce((n, d) => n + d.checks, 0);
  return {
    days,
    tasks: tasks.length,
    done: tasks.filter((t) => t.data.done).length,
    focus: sum(period.filter((x) => x.kind === "focus")),
    rate: total ? Math.round((checks / total) * 100) : null,
    checks,
    total,
  };
}
export function Insights({ items, today }: Props) {
  const [offset, setOffset] = useState(0);
  const end = shift(today, offset);
  const { days, tasks, done, focus, rate, checks, total } = summarize(
    items,
    end,
  );
  const max = Math.max(1, ...days.flatMap((d) => [d.planned, d.actual]));
  const [selected, select] = useState(6);
  const current = days[selected];
  const highlights = [
    {
      title: "Tasks done",
      value: done + " / " + tasks,
      icon: <CircleCheck size={18} />,
    },
    { title: "Focus", value: mins(focus), icon: <Flame size={18} /> },
    {
      title: "Habits",
      value: rate === null ? "—" : rate + "%",
      icon: <Target size={18} />,
    },
  ];
  return (
    <div className="pl">
      <div className="pl-tools">
        <h2>
          {pretty(days[0].date)} –{" "}
          {pretty(end, { month: "short", day: "numeric", year: "numeric" })}
        </h2>
        <div className="pl-line">
          <button
            className="secondary"
            aria-label="Earlier week"
            onClick={() => setOffset(offset - 7)}
          >
            <ChevronLeft size={16} />
          </button>
          <button className="secondary" onClick={() => setOffset(0)}>
            Last 7 days
          </button>
          <button
            className="secondary"
            aria-label="Later week"
            disabled={offset === 0}
            onClick={() => setOffset(offset + 7)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className="pl-stats">
        {highlights.map((h) => (
          <div className="pl-card" key={h.title}>
            <small>
              {h.icon}
              {h.title}
            </small>
            <strong>{h.value}</strong>
          </div>
        ))}
      </div>
      <div className="pl-card">
        <div className="pl-tools">
          <h3>Planned and recorded time</h3>
          <div className="pl-key">
            <span>Planned</span>
            <span>Recorded</span>
          </div>
        </div>
        <small>
          Task estimates compared with focus sessions and manual activities.
          Overlaps count twice.
        </small>
        <div className="pl-bars">
          {days.map((d, j) => {
            const label =
              pretty(d.date) +
              " · " +
              mins(d.planned) +
              " planned · " +
              mins(d.actual) +
              " recorded";
            return (
              <button
                key={d.date}
                aria-label={label}
                title={label}
                aria-pressed={j === selected}
                onClick={() => select(j)}
              >
                <span>
                  <i style={{ height: (d.planned / max) * 100 + "%" }} />
                  <i style={{ height: (d.actual / max) * 100 + "%" }} />
                </span>
                <small>{pretty(d.date, { weekday: "short" })}</small>
              </button>
            );
          })}
        </div>
        <div className="pl-row" aria-live="polite">
          {pretty(current.date)} · {mins(current.planned)} planned ·{" "}
          {mins(current.actual)} recorded
        </div>
      </div>
      <div className="pl-card">
        <div className="pl-tools">
          <h3>Mood and habits</h3>
          <small>
            {checks} of {total} check-ins
          </small>
        </div>
        <div className="pl-mood">
          {days.map((d) => (
            <div key={d.date}>
              <small>{pretty(d.date, { weekday: "short" })}</small>
              <span
                role="img"
                aria-label={d.mood ? moods[d.mood - 1] : "No mood"}
              >
                {d.mood ? faces[d.mood - 1] : "·"}
              </span>
              <small>{d.possible ? d.checks + "/" + d.possible : "—"}</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

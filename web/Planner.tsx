import { todayKey, timeNow } from "./clock";
import { useDirection } from "./direction";
import { Counter } from "./Counter";
import { useDialog } from "./useDialog";
import { SegmentedControl } from "./SegmentedControl";
import { TaskTitle } from "./EmojiPicker";
import {
  clockAt,
  monthRowCapacity,
  startOf,
  spanOf,
  minuteOf,
  packDay,
  resizeTask,
  dragEdge,
  snapMinute,
  step,
  type Edge,
} from "./calendarLayout";
import { FocusTimer } from "./FocusTimer";
export { FocusClock } from "./FocusTimer";
import { Alert } from "./Feedback";
import { DateTimePicker } from "./DateTimePicker";

import { PriorityFlag, priorityNames } from "./Priority";
import { useEffect, useState, useRef } from "react";
import { ChevronLeft, ChevronRight, Clock3, Plus, Trash2 } from "lucide-react";
import { useConfirm } from "./Feedback";
import {
  getListSlots,
  newTask,
  shift,
  reschedule,
  type Item,
  type Props,
} from "./model";
import type { DayFormat } from "./calendar";
import { useCalendar } from "./CalendarContext";
import "./Planner.css";
import "./Split.css";

const range = (start: string, length: number) =>
  Array.from({ length }, (_, index) => shift(start, index));
const mins = (n: number) =>
  n < 60
    ? n + "m"
    : Math.floor(n / 60) + "h" + (n % 60 ? " " + (n % 60) + "m" : "");
const pad = (n: number) => String(n).padStart(2, "0");
const recorded = (item: Item) => item.kind === "focus";
const minutesNow = () => {
  const [hours, rest] = timeNow().split(":").map(Number);
  return hours * 60 + rest;
};
function useMinute() {
  const [minute, setMinute] = useState(minutesNow);
  useEffect(() => {
    const id = setInterval(() => setMinute(minutesNow()), 15000);
    return () => clearInterval(id);
  }, []);
  return minute;
}
const byTime = (a: Item, b: Item) =>
  (a.data.time || "").localeCompare(b.data.time || "");
export function Calendar({
  items,
  today,
  edit,
  put,
  menuButton,
}: Props & { menuButton?: React.ReactNode }) {
  const {
    dayOfMonth,
    displayDate,
    longDate,
    monthKey,
    monthStart: firstOfMonth,
    shiftMonth,
    weekOffset,
  } = useCalendar();
  const pretty = (
    iso: string,
    options: DayFormat = { month: "short", day: "numeric" },
  ) => displayDate(iso, options);
  const weekStart = (iso: string) => shift(iso, -weekOffset(iso));
  const [cursor, setCursor] = useState(today);
  const [view, setView] = useState<"Day" | "Week" | "Month">("Week");
  const [drag, setDrag] = useState<number>();
  const [error, setError] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const untimed = useRef<HTMLElement>(null);
  const [untimedHeight, measureUntimed] = useState(0);
  const minute = useMinute();
  useDirection(cursor, grid);
  const [{ height, width }, measure] = useState({ height: 960, width: 1000 });
  const [more, expand] = useState<Item[]>([]);
  const slotOf = new Map(getListSlots(items).map((l) => [l.name, l.slot]));
  useEffect(() => {
    if (!grid.current || !window.ResizeObserver) return;
    const observer = new ResizeObserver((entries) =>
      measure({
        height: entries[0].contentRect.height,
        width: entries[0].contentRect.width,
      }),
    );
    observer.observe(grid.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const row = untimed.current;
    if (!row || !window.ResizeObserver) return;
    const observer = new ResizeObserver(() => measureUntimed(row.offsetHeight));
    observer.observe(row);
    return () => observer.disconnect();
  }, [view]);
  const monthRows = monthRowCapacity(height);
  const month = monthKey(cursor);
  const monthStart = firstOfMonth(month);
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
      setCursor(firstOfMonth(shiftMonth(month, sign)));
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
  const live = dates.includes(today) && today === todayKey();
  const nowHour = Math.floor(minute / 60);
  const first = Math.min(
    live ? nowHour : 8,
    8,
    ...scheduled.map((x) => Math.floor(startOf(x) / 60)),
  );
  const last = Math.min(
    24,
    Math.max(
      22,
      live ? nowHour + 1 : 0,
      ...scheduled.map((x) => Math.ceil((startOf(x) + spanOf(x)) / 60)),
    ),
  );
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const hourHeight = Math.max(1, (height - 28 - untimedHeight) / hours.length);
  const minimum = (18 * 60) / hourHeight;
  const positions = new Map(
    dates.flatMap((d) => [
      ...packDay(
        scheduled.filter((t) => t.date === d),
        minimum,
      ),
    ]),
  );
  const past = (date: string, hour: number) => {
    if (!live || date > today) return "0%";
    if (date < today) return "100%";
    return Math.max(0, Math.min(1, minute / 60 - hour)) * 100 + "%";
  };
  const [preview, showPreview] = useState<Item>();
  const grabbedY = useRef<number | undefined>(undefined);
  const resizing = useRef<
    { y: number; item: Item; edge: Edge; moved: boolean } | undefined
  >(undefined);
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
  function destination(
    e: React.DragEvent,
    date: string,
    time?: string,
    untimed = false,
  ) {
    const item = items.find((t) => t.id === drag && t.kind === "task");
    if (!item) return;
    if (time) {
      const rect = e.currentTarget.getBoundingClientRect();
      const timed =
        grabbedY.current !== undefined && Number.isFinite(e.clientY);
      const origin = timed ? startOf(item) : minuteOf(time);
      const pixels = e.clientY - (timed ? grabbedY.current! : rect.top);
      const moved =
        rect.height && Number.isFinite(pixels)
          ? (pixels * 60) / rect.height
          : 0;
      time = clockAt(snapMinute(origin, moved, first * 60, last * 60 - step));
    }
    return reschedule({
      ...item,
      date,
      data: {
        ...item.data,
        ...(date !== item.date ? { monthDay: undefined } : {}),
        ...(time ? { time } : {}),
        ...(untimed ? { time: undefined } : {}),
      },
    });
  }
  const dropZone = (date: string, time?: string, untimed = false) => ({
    onDragOver: (e: React.DragEvent) => {
      const next = destination(e, date, time, untimed);
      if (!next) return;
      e.preventDefault();
      if (untimed) showPreview(undefined);
      if (
        time &&
        (preview?.date !== date || preview.data.time !== next.data.time)
      )
        showPreview(next);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      const next = destination(e, date, time, untimed);
      if (next) void commit(next);
    },
  });
  function handles(t: Item) {
    return (["start", "end"] as const).map((edge) => {
      function resized(y: number) {
        const active = resizing.current;
        if (!active) return;
        return dragEdge(
          active.item,
          active.edge,
          ((y - active.y) * 60) / hourHeight,
        );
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
            resizing.current = { y: e.clientY, item: t, edge, moved: false };
            showPreview(t);
          }}
          onPointerMove={(e) => {
            const active = resizing.current;
            if (!active || !e.currentTarget.hasPointerCapture(e.pointerId))
              return;
            if (Math.abs(e.clientY - active.y) > 3) active.moved = true;
            showPreview(resized(e.clientY) ?? active.item);
          }}
          onPointerUp={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const next = resized(e.clientY);
            const still = resizing.current && !resizing.current.moved;
            if (next && !still) return void commit(next);
            finishDrag();
            if (still) edit(t);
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
  const tintOf = (t: Item) =>
    t.kind === "task"
      ? "tint" + ((slotOf.get(t.data.list || "Inbox") ?? 0) % 5)
      : "";
  function block(t: Item, slot?: { hour: number }) {
    const {
      data: { time, done, minutes, list },
    } = t;
    const { columns } = positions.get(t.id) ?? { columns: 1 };
    const chipWidth = (width - 52) / dates.length / columns - 4;
    const chipHeight = (Math.min(spanOf(t), 24 * 60) / 60) * hourHeight;
    const short = chipHeight < 36,
      narrow = chipWidth < 96;
    const lines = Math.max(
      1,
      Math.floor(
        short ? (chipHeight - 2) / 13 : (chipHeight - (narrow ? 4 : 18)) / 16,
      ),
    );
    const label = [
      t.kind === "focus" ? "Focus" : "",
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
        style={
          slot
            ? ({
                ...rect(t, slot.hour),
                "--lines": lines,
              } as React.CSSProperties)
            : undefined
        }
        data-moving={preview?.id === t.id}
        data-narrow={slot ? narrow : undefined}
        data-tight={slot ? chipWidth < 64 : undefined}
        data-short={slot ? short : undefined}
        data-record={t.id}
        className={"calEntry " + (done ? "calFinished " : "") + tintOf(t)}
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
          {time && (
            <small>
              {time}
              {day && minutes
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
  const [lead, accent, sub] = day
    ? [
        pretty(cursor, { weekday: "long" }) + ", ",
        pretty(cursor, { month: "short", day: "numeric", year: "numeric" }),
        "",
      ]
    : week
      ? [
          "Week of ",
          pretty(start),
          pretty(start) +
            " – " +
            pretty(dates[6], {
              month: "short",
              day: "numeric",
              year: "numeric",
            }),
        ]
      : [
          pretty(cursor, { month: "long" }) + " ",
          pretty(cursor, { year: "numeric" }),
          "",
        ];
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
        <h2 className="calHeading">
          {lead}
          <em>{accent}</em>
          {sub && <small>{sub}</small>}
        </h2>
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
        <SegmentedControl
          label="Calendar view"
          value={view}
          onChange={setView}
          options={(["Day", "Week", "Month"] as const).map((value) => ({
            value,
            label: value,
          }))}
        />
      </div>
      {error && <Alert error>{error}</Alert>}
      <div className="calBody">
        <div ref={grid} className="pl-scroll">
          {day || week ? (
            <div
              style={{
                gridTemplateRows:
                  "28px auto repeat(" + hours.length + ",minmax(0,1fr))",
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
                  {pretty(d, { weekday: "short" })} {dayOfMonth(d)}
                </button>
              ))}
              <small ref={untimed} className="calUntimedLabel">
                No time
              </small>
              {dates.map((d) => (
                <div
                  key={d}
                  className="calUntimed"
                  role="group"
                  aria-label={"No time, " + longDate(d)}
                  {...dropZone(d, undefined, true)}
                >
                  <button
                    className="calAdd"
                    aria-label={"New task " + d}
                    onClick={() => add(d)}
                  >
                    <Plus size={14} />
                  </button>
                  {anytime.filter((t) => t.date === d).map((t) => block(t))}
                </div>
              ))}
              {hours.map((h) => (
                <div key={h} className="pl-hour">
                  <small>
                    {pad(h)}:00
                    {live && h === nowHour && (
                      <time
                        className="calNowTime"
                        style={{ top: ((minute % 60) / 60) * 100 + "%" }}
                      >
                        {clockAt(minute)}
                      </time>
                    )}
                  </small>
                  {dates.map((d) => {
                    return (
                      <div
                        className="pl-slot"
                        key={d}
                        style={{ "--past": past(d, h) } as React.CSSProperties}
                        {...dropZone(d, pad(h) + ":00")}
                      >
                        {[pad(h) + ":00", pad(h) + ":30"].map((time) => (
                          <button
                            key={time}
                            className="calAdd"
                            aria-label={"New task " + d + " " + time}
                            onClick={() => add(d, time)}
                          >
                            <Plus size={14} />
                          </button>
                        ))}
                        {scheduled
                          .filter(
                            (t) =>
                              t.date === d && Math.floor(startOf(t) / 60) === h,
                          )
                          .map((t) => block(t, { hour: h }))}
                        {live && d === today && h === nowHour && (
                          <span
                            className="calNow"
                            aria-hidden="true"
                            style={{ top: ((minute % 60) / 60) * 100 + "%" }}
                          />
                        )}
                        {preview?.date === d &&
                          Math.floor(startOf(preview) / 60) === h && (
                            <div
                              className={"calPreview " + tintOf(preview)}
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
            <div className="pl-month" data-compact={monthRows === 0}>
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
                    className={monthKey(d) === month ? "" : "pl-outer"}
                    {...dropZone(d)}
                  >
                    <button
                      className={"pl-date " + (today === d ? "is-today" : "")}
                      aria-label={"Open " + longDate(d)}
                      onClick={() => goDay(d)}
                    >
                      {dayOfMonth(d)}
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
  const ref = useDialog();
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
const historyPage = 100;
export function Focus({
  items,
  edit,
  put,
  today,
  focusId,
  remove,
}: Props & { remove?: (x: Item) => Promise<void> }) {
  const ask = useConfirm();
  const { displayDate } = useCalendar();
  const pretty = (iso: string, options: DayFormat) => displayDate(iso, options);
  const history = items
    .filter((x) => x.kind === "focus")
    .sort((a, b) => b.date.localeCompare(a.date) || byTime(b, a));
  const [shown, setShown] = useState(historyPage);
  const groups = new Map<string, Item[]>();
  for (const x of history.slice(0, shown)) {
    if (!groups.has(x.date)) groups.set(x.date, []);
    groups.get(x.date)!.push(x);
  }
  const done = history.filter((x) => x.date === today);
  const durationOf = (records: Item[]) =>
    records.reduce((n, x) => n + (x.data.minutes || 0), 0);
  const summary: [string, number, ((n: number) => string)?][] = [
    ["Today's sessions", done.length],
    ["Today's focus", durationOf(done), mins],
    ["Total sessions", history.length],
    ["Total focus time", durationOf(history), mins],
  ];
  return (
    <div className="pl workspaceSplit">
      <FocusTimer items={items} put={put} focusId={focusId} />
      <aside className="focusHistory">
        <h2>Overview</h2>
        <div className="focusTotals">
          {summary.map(([label, n, format]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>
                <Counter value={n} format={format} />
              </strong>
            </div>
          ))}
        </div>
        <div className="pl-tools">
          <h2>Focus record</h2>
          <button
            className="iconButton"
            aria-label="Add focus record"
            onClick={() =>
              edit({
                kind: "focus",
                title: "Focus session",
                date: today,
                data: {
                  time: timeNow(),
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
              <div className="focusRow" key={x.id}>
                <button
                  className="focusRecord"
                  data-record={x.id}
                  onClick={() => edit(x)}
                >
                  <Clock3 />
                  <small>{x.data.time}</small>
                  <small>{mins(x.data.minutes || 0)}</small>
                  <strong>{x.title}</strong>
                </button>
                {remove && (
                  <button
                    className="focusDelete"
                    aria-label={"Delete " + x.title + " " + x.data.time}
                    title="Delete focus record"
                    onClick={() =>
                      ask({
                        title: "Delete this focus record?",
                        description:
                          "“" +
                          x.title +
                          "” will be deleted. You can undo this for an hour, until Tempo is reloaded.",
                        action: "Delete",
                        accept: () => void remove(x).catch(() => {}),
                      })
                    }
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
            ))}
          </section>
        ))}
        {history.length > shown && (
          <button
            className="secondary"
            onClick={() => setShown(shown + historyPage)}
          >
            Show more
          </button>
        )}
      </aside>
    </div>
  );
}

export { Insights } from "./Insights";

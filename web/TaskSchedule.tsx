import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  AlarmClock,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Repeat,
  Sun,
  Sunrise,
  X,
} from "lucide-react";
import { Dropdown } from "./Dropdown";
import {
  dayKey,
  displayDate,
  minutes,
  reschedule,
  shift,
  taskDate,
  type Data,
  type Draft,
  type Item,
} from "./model";
import "./TaskSchedule.css";

const monthOf = (day: string) => day.slice(0, 7) + "-01";
const weekday = (day: string) => new Date(day + "T12:00").getDay();
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const shortcuts = [
  { days: 0, label: "Today", Icon: Sun },
  { days: 1, label: "Tomorrow", Icon: Sunrise },
  { days: 7, label: "Next week", Icon: CalendarPlus },
];
type Dates = { today: string; onPick: (date: string) => void };
export function DateShortcuts({ today, onPick }: Dates) {
  return (
    <>
      {shortcuts.map(({ days, label, Icon }) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          title={label}
          onClick={() => onPick(shift(today, days))}
        >
          <Icon />
        </button>
      ))}
    </>
  );
}
function Calendar({ date, today, onPick }: Dates & { date: string }) {
  const [month, browse] = useState(monthOf(date));
  const start = shift(month, -weekday(month));
  function choose(d: string) {
    browse(monthOf(d));
    onPick(d);
  }
  return (
    <>
      <div className="tsQuick">
        <DateShortcuts today={today} onPick={choose} />
      </div>
      <div className="tsMonth">
        <b>{displayDate(month, { month: "long", year: "numeric" })}</b>
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => browse(monthOf(shift(month, -1)))}
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => browse(monthOf(shift(month, 32)))}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="tsGrid">
        {weekdays.map((name) => (
          <span key={name}>{name[0]}</span>
        ))}
        {Array.from({ length: 42 }, (_, i) => shift(start, i)).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === date}
            aria-label={d}
            aria-current={d === today ? "date" : undefined}
            className={monthOf(d) !== month ? "tsMuted" : ""}
            onClick={() => choose(d)}
          >
            {Number(d.slice(-2))}
          </button>
        ))}
      </div>
    </>
  );
}

const repeats = [
  { value: "", label: "Never" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly · choose days" },
  { value: "monthly", label: "Monthly" },
];
function RepeatControl({
  date,
  data,
  patch,
}: {
  date: string;
  data: Data;
  patch: (update: Data) => void;
}) {
  const days = data.weekdays ?? [];
  return (
    <>
      <Dropdown
        label="Repeat"
        value={data.repeat || ""}
        options={repeats}
        onChange={(v) => {
          if (v !== (data.repeat || ""))
            patch({
              repeat: (v || undefined) as Data["repeat"],
              weekdays: v === "weekly" ? [weekday(date)] : undefined,
              monthDay: undefined,
            });
        }}
      />
      {data.repeat === "weekly" && (
        <div className="tsWeekdays" role="group" aria-label="Repeat days">
          {weekdays.map((name, i) => {
            const checked = days.includes(i);
            return (
              <button
                type="button"
                key={i}
                aria-pressed={checked}
                disabled={checked && days.length === 1}
                onClick={() =>
                  patch({
                    weekdays: checked
                      ? days.filter((d) => d !== i)
                      : [...days, i],
                  })
                }
              >
                {name}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

type Task = Draft | Item;
type Props = {
  value: Task;
  onChange: (value: Task) => void;
  disabled?: boolean;
};
const fields = [
  { label: "Time", key: "time", Icon: Clock3 },
  { label: "Reminder", key: "reminder", Icon: AlarmClock },
  { label: "Repeat", key: "repeat", Icon: Repeat },
  { label: "Due date", key: "due", Icon: CalendarClock },
] as const;
export function TaskSchedule({ value, onChange, disabled = false }: Props) {
  const today = dayKey(new Date()),
    id = useId();
  const [draft, set] = useState<Task | null>(null);
  const [duration, showDuration] = useState(false);
  const [expanded, expand] = useState("");
  const [calendarKey, resetCalendar] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null),
    box = useRef<HTMLDivElement>(null);
  const open = !!draft && !disabled;
  useLayoutEffect(() => {
    if (!open) {
      set(null);
      return;
    }
    const popup = box.current!,
      button = trigger.current!;
    popup.showPopover?.();
    function place() {
      const rect = button.getBoundingClientRect();
      const vp = window.visualViewport;
      const width = vp?.width ?? window.innerWidth,
        height = vp?.height ?? window.innerHeight;
      const x = vp?.offsetLeft ?? 0,
        y = vp?.offsetTop ?? 0;
      popup.style.maxHeight = Math.max(0, height - 16) + "px";
      popup.style.left =
        Math.max(
          x + 8,
          Math.min(rect.left, x + width - popup.offsetWidth - 8),
        ) + "px";
      popup.style.top =
        Math.max(
          y + 8,
          Math.min(rect.bottom + 6, y + height - popup.offsetHeight - 8),
        ) + "px";
    }
    function outside(e: Event) {
      if (
        e.target instanceof Node &&
        !popup.contains(e.target) &&
        !button.contains(e.target)
      )
        set(null);
    }
    place();
    popup.focus({ preventScroll: true });
    const observer = window.ResizeObserver ? new ResizeObserver(place) : null;
    observer?.observe(popup);
    window.addEventListener("resize", place);
    window.visualViewport?.addEventListener("resize", place);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (expanded && !duration)
      box.current
        ?.querySelector(".tsField")
        ?.scrollIntoView?.({ block: "nearest" });
  }, [expanded, duration, draft?.data.repeat]);
  const current = value.data;
  const overdue =
    !current.done &&
    (value.date < today || (!!current.due && current.due < today));
  const dateLabel = taskDate(value.date, today);
  const data = draft?.data ?? current;
  function patch(update: Data, date = draft?.date) {
    if (draft && date)
      set(reschedule({ ...draft, date, data: { ...draft.data, ...update } }));
  }
  function close() {
    set(null);
    trigger.current?.focus({ preventScroll: true });
  }
  function apply() {
    if (!draft) return;
    if (
      data.minutes !== undefined &&
      (!Number.isInteger(data.minutes) ||
        data.minutes < 1 ||
        data.minutes > 1440)
    ) {
      showDuration(true);
      return;
    }
    const invalid =
      box.current?.querySelector<HTMLInputElement>("input:invalid");
    if (invalid) {
      invalid.reportValidity();
      return;
    }
    onChange(draft);
    close();
  }
  return (
    <>
      <button
        type="button"
        ref={trigger}
        aria-label="Schedule task"
        title={[
          displayDate(value.date),
          current.time,
          current.due && "Due " + current.due,
          current.reminder && "Remind " + current.reminder.replace("T", " "),
          current.repeat,
          current.minutes && minutes(current.minutes),
        ]
          .filter(Boolean)
          .join(" · ")}
        aria-describedby={id + "-summary"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled}
        className={"tsTrigger" + (overdue ? " red" : "")}
        onClick={() => {
          showDuration(false);
          expand("");
          set(open ? null : value);
        }}
      >
        <CalendarDays />
        <span id={id + "-summary"}>
          {dateLabel} {current.time}
          {current.minutes ? " · " + minutes(current.minutes) : ""}
        </span>
        {current.reminder && <AlarmClock aria-label="Reminder" />}
        {current.repeat && <Repeat aria-label={"Repeats " + current.repeat} />}
      </button>
      {draft && open && (
        <div
          id={id}
          ref={box}
          tabIndex={-1}
          className="tsPopup"
          popover="manual"
          role="dialog"
          aria-label="Task schedule"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              e.preventDefault();
              close();
            }
            if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
              e.preventDefault();
              apply();
            }
          }}
        >
          <div className="tsTabs">
            <button
              type="button"
              aria-pressed={!duration}
              onClick={() => showDuration(false)}
            >
              Date
            </button>
            <button
              type="button"
              aria-pressed={duration}
              onClick={() => showDuration(true)}
            >
              Duration
            </button>
          </div>
          <div className="tsBody">
            {duration ? (
              <div className="tsDuration">
                <label>
                  Estimate (min)
                  <input
                    type="number"
                    min="1"
                    max="1440"
                    placeholder="No estimate"
                    value={data.minutes ?? ""}
                    onChange={(e) =>
                      patch({
                        minutes: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      })
                    }
                  />
                </label>
                <div className="tsQuick">
                  {[15, 30, 45, 60].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={n === data.minutes}
                      onClick={() => patch({ minutes: n })}
                    >
                      {minutes(n)}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-label="Remove estimate"
                    onClick={() => patch({ minutes: undefined })}
                  >
                    <X />
                  </button>
                </div>
                {data.minutes !== undefined &&
                  (!Number.isInteger(data.minutes) ||
                    data.minutes < 1 ||
                    data.minutes > 1440) && (
                    <div role="alert">
                      Use 1 to 1440 whole minutes or leave blank.
                    </div>
                  )}
              </div>
            ) : (
              <>
                <Calendar
                  key={calendarKey}
                  date={draft.date}
                  today={today}
                  onPick={(date) =>
                    patch(
                      date === draft.date ? {} : { monthDay: undefined },
                      date,
                    )
                  }
                />
                {fields.map(({ key, label, Icon }) => {
                  const active = expanded === key;
                  return (
                    <div key={key}>
                      <button
                        type="button"
                        aria-label={label}
                        className="tsLine"
                        aria-expanded={active}
                        onClick={() => expand(active ? "" : key)}
                      >
                        <Icon />
                        {label}
                        <span>{data[key]?.replace("T", " ")}</span>
                        <ChevronRight />
                      </button>
                      {active && (
                        <div className="tsField">
                          {key === "repeat" ? (
                            <RepeatControl
                              date={draft.date}
                              data={data}
                              patch={patch}
                            />
                          ) : (
                            <input
                              type={
                                key === "time"
                                  ? "time"
                                  : key === "due"
                                    ? "date"
                                    : "datetime-local"
                              }
                              aria-label={key === "time" ? "Start time" : label}
                              value={data[key] ?? ""}
                              onChange={(e) =>
                                patch({
                                  [key]: e.target.value || undefined,
                                  ...(key === "reminder"
                                    ? { lead: undefined }
                                    : {}),
                                })
                              }
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>
          <div className="tsActions">
            <button
              type="button"
              className="secondary"
              title="Reset to today and remove schedule details"
              onClick={() => {
                patch(
                  {
                    time: undefined,
                    lead: undefined,
                    reminder: undefined,
                    due: undefined,
                    minutes: undefined,
                    repeat: undefined,
                    weekdays: undefined,
                    monthDay: undefined,
                  },
                  today,
                );
                expand("");
                resetCalendar((k) => k + 1);
                showDuration(false);
              }}
            >
              Clear
            </button>
            <button type="button" className="primary" onClick={apply}>
              OK
            </button>
          </div>
        </div>
      )}
    </>
  );
}

import { todayKey } from "./clock";
import { usePicker } from "./usePicker";
import { SegmentedControl } from "./SegmentedControl";
import { Calendar, DateTimePicker } from "./DateTimePicker";
import { Weekdays } from "./Weekdays";
import { minuteOf, clockAt } from "./calendarLayout";
import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  AlarmClock,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  Clock3,
  Repeat,
  X,
} from "lucide-react";
import { Dropdown } from "./Dropdown";
import {
  clearTaskDate,
  minutes,
  reschedule,
  type Data,
  type Draft,
  type Item,
} from "./model";
import { useCalendar } from "./CalendarContext";
import "./TaskSchedule.css";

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
  const { weekdayOf, dayOfMonth, system } = useCalendar();
  const days = data.weekdays ?? [];
  return (
    <>
      <Dropdown
        label="Repeat"
        value={data.repeat || ""}
        options={repeats.map((r) =>
          r.value === "monthly" && system === "shamsi"
            ? {
                ...r,
                label:
                  "Monthly on day " +
                  (data.monthCal === system && data.monthDay
                    ? data.monthDay
                    : dayOfMonth(date || todayKey())),
              }
            : r,
        )}
        onChange={(v) => {
          if (v !== (data.repeat || ""))
            patch({
              repeat: (v || undefined) as Data["repeat"],
              weekdays:
                v === "weekly" ? [weekdayOf(date || todayKey())] : undefined,
              monthDay: undefined,
            });
        }}
      />
      {data.repeat === "weekly" && (
        <Weekdays value={days} onChange={(weekdays) => patch({ weekdays })} />
      )}
    </>
  );
}

function invalidDuration(value?: number) {
  return (
    value !== undefined &&
    (!Number.isInteger(value) || value < 1 || value > 1440)
  );
}
function TimeControl({
  data,
  patch,
  estimate = false,
}: {
  data: Data;
  patch: (update: Data) => void;
  estimate?: boolean;
}) {
  const invalid = invalidDuration(data.minutes);
  const end =
    data.time && data.minutes && !invalid
      ? minuteOf(data.time) + data.minutes
      : undefined;
  return (
    <div className="tsDuration">
      <div className="tsRange">
        <div className="dtField">
          Start time
          <DateTimePicker
            kind="time"
            label="Start time"
            value={data.time ?? ""}
            clearable
            onChange={(time) => patch({ time: time || undefined })}
          />
        </div>
        <label>
          {estimate ? "Estimate (min)" : "Duration (min)"}
          <input
            type="number"
            min="1"
            max="1440"
            placeholder="No estimate"
            value={data.minutes ?? ""}
            onChange={(e) =>
              patch({
                minutes: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          />
        </label>
      </div>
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

      {invalid ? (
        <div role="alert">Use 1 to 1440 whole minutes or leave blank.</div>
      ) : (
        end !== undefined && (
          <output className="tsEnd">
            Ends at {clockAt(end)}
            {end >= 1440 ? " next day" : ""}
          </output>
        )
      )}
    </div>
  );
}
type Task = Draft | Item;
type Props = {
  value: Task;
  onChange: (value: Task) => void;
  disabled?: boolean;
  live?: boolean;
};
const fields = [
  { label: "Time", key: "time", Icon: Clock3 },
  { label: "Reminder", key: "reminder", Icon: AlarmClock },
  { label: "Repeat", key: "repeat", Icon: Repeat },
  { label: "Due date", key: "due", Icon: CalendarClock },
] as const;
export function TaskSchedule({
  value,
  onChange,
  disabled = false,
  live = false,
}: Props) {
  const { displayDate, taskDate } = useCalendar();
  const today = todayKey(),
    id = useId();
  const [draft, set] = useState<Task | null>(null);
  const [duration, showDuration] = useState(false);
  const [expanded, expand] = useState("");
  const [calendarKey, resetCalendar] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null),
    box = useRef<HTMLDivElement>(null);
  const open = !!draft && !disabled;
  usePicker(open, trigger, box, () => set(null));
  useLayoutEffect(() => {
    if (expanded && !duration)
      box.current
        ?.querySelector(".tsField")
        ?.scrollIntoView?.({ block: "nearest" });
  }, [expanded, duration, draft?.data.repeat]);
  const current = value.data;
  const overdue =
    !!value.date &&
    !current.done &&
    (value.date < today || (!!current.due && current.due < today));
  const dateLabel = taskDate(value.date, today);
  const data = draft?.data ?? current;
  function stage(next: Task) {
    set(next);
    if (live && !invalidDuration(next.data.minutes)) onChange(next);
  }
  function patch(update: Data, date = draft?.date) {
    if (!draft) return;
    const needsDate =
      update.time || update.repeat || update.reminder || update.due;
    stage(
      reschedule({
        ...draft,
        date: date || (needsDate ? today : ""),
        data: { ...draft.data, ...update },
      }),
    );
  }
  function close() {
    set(null);
    trigger.current?.focus({ preventScroll: true });
  }
  function apply() {
    if (!draft) return;
    if (invalidDuration(data.minutes)) {
      if (expanded !== "time") showDuration(true);
      return;
    }
    const invalid =
      box.current?.querySelector<HTMLInputElement>("input:invalid");
    if (invalid) {
      invalid.reportValidity();
      return;
    }
    if (!live) onChange(draft);
    close();
  }
  return (
    <>
      <button
        type="button"
        ref={trigger}
        aria-label="Schedule task"
        title={[
          value.date ? displayDate(value.date) : "No date",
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
          <SegmentedControl
            className="tsTabs"
            label="Schedule options"
            value={duration ? "duration" : "date"}
            options={[
              { value: "date", label: "Date" },
              { value: "duration", label: "Duration" },
            ]}
            onChange={(v) => showDuration(v === "duration")}
          />
          <div className="tsBody">
            {duration ? (
              <TimeControl data={data} patch={patch} estimate />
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
                        <span>
                          {key === "time" &&
                          data.time &&
                          data.minutes &&
                          !invalidDuration(data.minutes)
                            ? data.time + " · " + minutes(data.minutes)
                            : data[key]?.replace("T", " ")}
                        </span>
                        <ChevronRight />
                      </button>
                      {active && (
                        <div className="tsField">
                          {key === "time" ? (
                            <TimeControl data={data} patch={patch} />
                          ) : key === "repeat" ? (
                            <RepeatControl
                              date={draft.date}
                              data={data}
                              patch={patch}
                            />
                          ) : (
                            <DateTimePicker
                              kind={key === "due" ? "date" : "datetime"}
                              label={
                                key === "due"
                                  ? "Choose deadline"
                                  : "Choose reminder"
                              }
                              baseDate={draft.date || today}
                              baseTime={data.time}
                              value={data[key] ?? ""}
                              clearable
                              onChange={(v) =>
                                patch({
                                  [key]: v || undefined,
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
              title="Clear date, time, reminder, repeat and deadline"
              onClick={() => {
                stage(clearTaskDate(draft));
                expand("");
                resetCalendar((k) => k + 1);
                showDuration(false);
              }}
            >
              Clear
            </button>
            {!live && (
              <button type="button" className="primary" onClick={apply}>
                OK
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

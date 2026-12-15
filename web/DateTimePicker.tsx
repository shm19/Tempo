import {
  useLayoutEffect,
  useState,
  useRef,
  useId,
  type RefObject,
} from "react";
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Sun,
  Sunrise,
} from "lucide-react";
import { dayKey, shift, displayDate } from "./model";
import { Dropdown } from "./Dropdown";
import "./TaskSchedule.css";
import "./DateTimePicker.css";
const monthOf = (day: string) => day.slice(0, 7) + "-01";
export const weekday = (day: string) => new Date(day + "T12:00").getDay();
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const shortcuts = [
  { days: 0, label: "Today", Icon: Sun },
  { days: 1, label: "Tomorrow", Icon: Sunrise },
  { days: 7, label: "Next week", Icon: CalendarPlus },
];
type Dates = { max?: string; today: string; onPick: (date: string) => void };
export function DateShortcuts({ today, onPick, max }: Dates) {
  return (
    <>
      {shortcuts.map(({ days, label, Icon }) => (
        <button
          key={label}
          disabled={!!max && shift(today, days) > max}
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
export function Calendar({
  date,
  today,
  onPick,
  max,
}: Dates & { date: string }) {
  const [month, browse] = useState(monthOf(date || today));
  const start = shift(month, -weekday(month));
  const grid = useRef<HTMLDivElement>(null);
  const [focused, focusDay] = useState("");
  const cursor = [focused, date, today, month].find(
    (d) => monthOf(d) === month,
  );
  useLayoutEffect(() => {
    if (focused)
      grid.current
        ?.querySelector<HTMLButtonElement>(
          'button[aria-label="' + focused + '"]',
        )
        ?.focus({ preventScroll: true });
  }, [focused]);
  function choose(d: string) {
    focusDay("");
    browse(monthOf(d));
    onPick(d);
  }
  return (
    <>
      <div className="tsQuick">
        <DateShortcuts max={max} today={today} onPick={choose} />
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
          disabled={!!max && monthOf(max) <= month}
          onClick={() => browse(monthOf(shift(month, 32)))}
        >
          <ChevronRight />
        </button>
      </div>
      <div ref={grid} className="tsGrid">
        {weekdays.map((name) => (
          <span key={name}>{name[0]}</span>
        ))}
        {Array.from({ length: 42 }, (_, i) => shift(start, i)).map((d) => (
          <button
            key={d}
            type="button"
            disabled={!!max && d > max}
            tabIndex={d === cursor ? 0 : -1}
            onKeyDown={(e) => {
              const step = (
                {
                  ArrowLeft: -1,
                  ArrowRight: 1,
                  ArrowUp: -7,
                  ArrowDown: 7,
                } as Record<string, number>
              )[e.key];
              if (!step) return;
              e.preventDefault();
              const next = shift(d, step);
              if (max && next > max) return;
              focusDay(next);
              browse(monthOf(next));
            }}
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

export function usePicker(
  open: boolean,
  trigger: RefObject<HTMLButtonElement | null>,
  box: RefObject<HTMLDivElement | null>,
  close: () => void,
) {
  const dismiss = useRef(close);
  dismiss.current = close;
  useLayoutEffect(() => {
    if (!open) {
      dismiss.current();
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
          Math.min(
            rect.bottom + popup.offsetHeight + 14 > height + y &&
              rect.top - y > popup.offsetHeight + 14
              ? rect.top - popup.offsetHeight - 6
              : rect.bottom + 6,
            y + height - popup.offsetHeight - 8,
          ),
        ) + "px";
    }
    function outside(e: Event) {
      if (
        e.target instanceof Node &&
        !popup.contains(e.target) &&
        !button.contains(e.target)
      )
        dismiss.current();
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
}
const options = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const value = String(i).padStart(2, "0");
    return { value, label: value };
  });
const hours = options(24),
  minutes = options(60);
type Props = {
  kind: "date" | "time" | "datetime";
  label: string;
  value: string;
  max?: string;
  baseDate?: string;
  baseTime?: string;
  clearable?: boolean;
  onChange: (value: string) => void;
};
export function DateTimePicker({
  kind,
  label,
  value,
  onChange,
  max,
  baseDate,
  baseTime,
  clearable,
}: Props) {
  const id = useId(),
    today = dayKey(new Date());
  const [draft, set] = useState<{ date: string; time: string } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null),
    box = useRef<HTMLDivElement>(null);
  const open = !!draft;
  usePicker(open, trigger, box, () => set(null));
  const date = kind === "time" ? "" : value.slice(0, 10);
  const time = kind === "date" ? "" : value.slice(-5);
  const summary = [
    date &&
      displayDate(date, { month: "short", day: "numeric", year: "numeric" }),
    time,
  ]
    .filter(Boolean)
    .join(" · ");
  function close() {
    set(null);
    trigger.current?.focus({ preventScroll: true });
  }
  function choose(next: string) {
    close();
    onChange(next);
  }
  return (
    <>
      <button
        type="button"
        ref={trigger}
        className="dtTrigger"
        aria-label={label}
        title={summary || label}
        aria-describedby={id + "-value"}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? id : undefined}
        onClick={() =>
          set(
            open
              ? null
              : {
                  date: date || baseDate || today,
                  time: time || baseTime || "09:00",
                },
          )
        }
      >
        <span id={id + "-value"}>
          {summary ||
            (kind === "date"
              ? "Choose date"
              : kind === "time"
                ? "Choose time"
                : "Set reminder")}
        </span>
        {kind === "time" ? <Clock3 /> : <CalendarDays />}
      </button>
      {draft && (
        <div
          className="tsPopup dtPopup"
          tabIndex={-1}
          ref={box}
          id={id}
          role="dialog"
          aria-label={label}
          popover="manual"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              close();
            }
          }}
        >
          <div className="tsBody">
            {kind !== "time" && (
              <Calendar
                date={draft.date}
                today={today}
                max={max}
                onPick={(next) =>
                  kind === "date" ? choose(next) : set({ ...draft, date: next })
                }
              />
            )}
            {kind !== "date" && (
              <>
                <div className="dtClock">
                  <span>Hour</span>
                  <span>Minute</span>
                  <Dropdown
                    label="Hour"
                    options={hours}
                    value={draft.time.slice(0, 2)}
                    onChange={(h) =>
                      set({ ...draft, time: h + draft.time.slice(2) })
                    }
                  />
                  <Dropdown
                    label="Minute"
                    options={minutes}
                    value={draft.time.slice(3)}
                    onChange={(m) =>
                      set({ ...draft, time: draft.time.slice(0, 3) + m })
                    }
                  />
                </div>
                <div className="tsQuick">
                  {["00", "15", "30", "45"].map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={draft.time.endsWith(m)}
                      onClick={() =>
                        set({ ...draft, time: draft.time.slice(0, 3) + m })
                      }
                    >
                      :{m}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          {(kind !== "date" || clearable) && (
            <div className="tsActions">
              {clearable && (
                <button
                  type="button"
                  className="secondary"
                  disabled={!value}
                  onClick={() => choose("")}
                >
                  Clear
                </button>
              )}
              {kind !== "date" && (
                <button
                  type="button"
                  className="primary"
                  onClick={() =>
                    choose(
                      kind === "time"
                        ? draft.time
                        : draft.date + "T" + draft.time,
                    )
                  }
                >
                  Set {kind === "time" ? "time" : "reminder"}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

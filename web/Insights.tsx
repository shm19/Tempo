import type { ListChange } from "./lists";
import { MoodByTag } from "./MoodByTag";
import { Counter } from "./Counter";
import { useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { listOptions } from "./EmojiPicker";
import { priorityOptions } from "./Priority";
import { Dropdown } from "./Dropdown";
import { useDialog } from "./useDialog";
import { getLists, shift, minutes, type Props } from "./model";
import { useCalendar } from "./CalendarContext";
import { focusDays } from "./insightData";
import { niceScale } from "./SpendingParts";
import type { DayFormat } from "./calendar";
import "./Insights.css";
const mins = (n: number) => minutes(n).trim();
function FocusDay({
  day,
  label,
  close,
}: {
  day: ReturnType<typeof focusDays>[number];
  label: string;
  close: () => void;
}) {
  const dialog = useDialog();
  const groups = [...day.groups].sort(
    (a, b) => b[1].minutes - a[1].minutes || a[0].localeCompare(b[0]),
  );
  return (
    <dialog
      className="focusDayDialog"
      ref={dialog}
      aria-labelledby="focus-day-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="focusDayHeader">
        <div>
          <h2 id="focus-day-title">{label}</h2>
          <small>{mins(day.focus)} focused</small>
        </div>
        <button
          type="button"
          aria-label="Close focus breakdown"
          onClick={close}
        >
          <X size={18} />
        </button>
      </div>
      {groups.length === 0 && (
        <p>No focus sessions match this day and filters.</p>
      )}
      {groups.map(([list, group]) => (
        <section className="focusDayGroup" key={list}>
          <div className="focusDayList">
            <h3>{list || "No list"}</h3>
            <strong>{mins(group.minutes)}</strong>
          </div>
          <ul>
            {[...group.sessions]
              .sort(
                (a, b) =>
                  (a.data.time ?? "").localeCompare(b.data.time ?? "") ||
                  a.id - b.id,
              )
              .map((session) => (
                <li key={session.id}>
                  <div>
                    <span>{session.title.trim() || "Focus session"}</span>
                    {session.data.time && <small>{session.data.time}</small>}
                  </div>
                  <span>{mins(session.data.minutes ?? 0)}</span>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </dialog>
  );
}

export function Insights({
  items,
  today,
  listChange,
}: Props & { listChange?: ListChange }) {
  const { displayDate } = useCalendar();
  const pretty = (
    date: string,
    opts: DayFormat = { month: "short", day: "numeric" },
  ) => displayDate(date, opts);
  const [offset, setOffset] = useState(0);
  const end = shift(today, offset);
  const [list, setList] = useState("");
  const [seenChange, seeChange] = useState(listChange);
  if (seenChange !== listChange) {
    seeChange(listChange);
    if (listChange && listChange.from === list) setList(listChange.to);
  }
  const [priority, setPriority] = useState("");
  const [detailDate, setDetail] = useState<string>();
  const lists = getLists(items);
  const days = focusDays(items, end, list, priority);
  const detailDay = days.find((day) => day.date === detailDate);
  const { top, ticks } = niceScale(Math.max(...days.map((d) => d.focus)));
  return (
    <div className="insights">
      <div className="insHead">
        <h2>
          {pretty(days[0].date)} –{" "}
          {pretty(end, { month: "short", day: "numeric", year: "numeric" })}
        </h2>
        <div className="insNav">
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
      <div className="insFilters">
        <Dropdown
          label="Insights list"
          value={list}
          onChange={setList}
          options={[{ value: "", label: "All lists" }, ...listOptions(lists)]}
        />
        <Dropdown
          label="Insights priority"
          value={priority}
          onChange={setPriority}
          options={[{ value: "", label: "All priorities" }, ...priorityOptions]}
        />
        {(list || priority) && (
          <button
            onClick={() => {
              setList("");
              setPriority("");
            }}
          >
            Reset
          </button>
        )}
        {priority && (
          <small>
            Shows focus sessions linked to tasks with this priority.
          </small>
        )}
      </div>
      <div className="insCard">
        <div className="insHead">
          <h3 id="focus-by-day-title">Focus time per day</h3>
        </div>
        <div
          className="insBars"
          role="group"
          aria-labelledby="focus-by-day-title"
        >
          {ticks.map((t) => (
            <u
              key={t}
              aria-hidden="true"
              className="insTick"
              style={{
                bottom:
                  "calc(var(--insLabel) + var(--insBar) * " + t / top + ")",
              }}
            >
              <span>{mins(t)}</span>
            </u>
          ))}
          {days.map((d) => {
            const label = pretty(d.date) + " · " + mins(d.focus) + " focus";
            return (
              <button
                type="button"
                className="insBar"
                aria-haspopup="dialog"
                onClick={() => setDetail(d.date)}
                key={d.date}
                aria-label={label}
                title={label}
                data-today={d.date === today ? true : undefined}
              >
                <strong className="focusAmount">
                  <Counter value={d.focus} format={mins} />
                </strong>
                <i
                  style={{
                    height: d.focus
                      ? "max(4px, calc(var(--insBar) * " + d.focus / top + "))"
                      : 0,
                  }}
                />
                <small>{pretty(d.date, { weekday: "short" })}</small>
              </button>
            );
          })}
        </div>
      </div>
      <MoodByTag items={items} today={today} />
      {detailDay && (
        <FocusDay
          day={detailDay}
          label={displayDate(detailDay.date)}
          close={() => setDetail(undefined)}
        />
      )}
    </div>
  );
}

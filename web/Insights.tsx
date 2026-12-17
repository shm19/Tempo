import { Counter } from "./Counter";
import { SegmentedControl } from "./SegmentedControl";
import { useState } from "react";
import { ChevronLeft, ChevronRight, CircleCheck } from "lucide-react";
import { listOptions, ListIcon, TaskTitle } from "./EmojiPicker";
import { priorityOptions } from "./Priority";
import { Dropdown } from "./Dropdown";
import {
  getLists,
  habitCount,
  habitDue,
  shift,
  faces,
  moods,
  minutes,
  type Props,
} from "./model";
import { useCalendar } from "./CalendarContext";
import { summarize } from "./insightData";
import type { DayFormat } from "./calendar";
import "./Insights.css";
const mins = (n: number) => minutes(n).trim();
export function Insights({ items, today }: Props) {
  const { displayDate } = useCalendar();
  const pretty = (
    date: string,
    opts: DayFormat = { month: "short", day: "numeric" },
  ) => displayDate(date, opts);
  const [offset, setOffset] = useState(0);
  const end = shift(today, offset);
  const [list, setList] = useState("");
  const [priority, setPriority] = useState("");
  const lists = getLists(items);
  const { days, byList, habits, actual, planned } = summarize(
    items,
    end,
    list,
    priority,
    today,
  );
  const [compare, setCompare] = useState(false);
  const longest = Math.max(
    1,
    ...byList.flatMap((row) => [row.planned, row.actual]),
  );
  const max = Math.max(
    1,
    ...days.flatMap((d) => (compare ? [d.planned, d.actual] : [d.focus])),
  );
  const [selected, select] = useState(6);
  const current = days[selected];
  return (
    <div className="pl insights">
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
          <button
            className="secondary"
            onClick={() => {
              setOffset(0);
              select(6);
            }}
          >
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
        <small>
          Filters apply to tasks and time.{" "}
          {priority &&
            "Only records linked to a task with this priority are included."}
        </small>
      </div>
      <div className="pl-card">
        <div className="pl-tools">
          <h3>
            {compare ? "Planned and recorded time" : "Focus time per day"}
          </h3>
          <SegmentedControl
            label="Time chart"
            value={compare ? "compare" : "focus"}
            options={[
              { value: "focus", label: "Focus" },
              { value: "compare", label: "Plan vs actual" },
            ]}
            onChange={(v) => setCompare(v === "compare")}
          />
        </div>
        {compare && (
          <div className="pl-tools">
            <div className="pl-key">
              <span>Planned</span>
              <span>Recorded</span>
            </div>
            <small>
              <Counter value={planned} format={mins} /> estimated ·{" "}
              <Counter value={actual} format={mins} /> logged across focus
              sessions and activities. Overlaps count twice.
            </small>
          </div>
        )}
        <div className="pl-bars">
          {days.map((d, j) => {
            const label = !compare
              ? pretty(d.date) + " · " + mins(d.focus) + " focus"
              : pretty(d.date) +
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
                {!compare && (
                  <strong className="focusAmount">
                    <Counter value={d.focus} format={mins} />
                  </strong>
                )}
                <span>
                  {!compare ? (
                    <i style={{ height: (d.focus / max) * 100 + "%" }} />
                  ) : (
                    <>
                      <i style={{ height: (d.planned / max) * 100 + "%" }} />
                      <i style={{ height: (d.actual / max) * 100 + "%" }} />
                    </>
                  )}
                </span>
                <small>{pretty(d.date, { weekday: "short" })}</small>
              </button>
            );
          })}
        </div>

        <section className="insDay" aria-live="polite">
          <div className="pl-tools">
            <h3>{displayDate(current.date)}</h3>
            <small>
              <Counter value={current.focus} format={mins} /> focus ·{" "}
              <Counter value={current.planned} format={mins} /> planned ·{" "}
              <Counter value={current.actual} format={mins} /> recorded
            </small>
          </div>
          {!current.completed.length && !current.logs.length && (
            <small>No completed tasks or time records for this day.</small>
          )}
          {current.completed.map((task) => (
            <div className="insEntry" key={task.id}>
              <CircleCheck size={16} />
              <span>
                <TaskTitle item={task} />
              </span>
              <small>
                {task.data.completedOn ? "Completed" : "Done · scheduled date"}
              </small>
            </div>
          ))}
          {current.logs.map((log) => (
            <div className="insEntry" key={log.id}>
              <small>{log.data.time}</small>
              <span>{log.title}</span>
              <small>
                {log.kind === "focus" ? "Focus" : "Activity"} ·{" "}
                {mins(log.data.minutes ?? 0)}
              </small>
            </div>
          ))}
          {current.completed.some((t) => !t.data.completedOn) && (
            <small>
              Older tasks without a completion date appear on their scheduled
              day.
            </small>
          )}
          {current.scheduled.length > 0 && (
            <details key={current.date} className="insSchedule">
              <summary>Scheduled tasks ({current.scheduled.length})</summary>
              {current.scheduled.map((t) => (
                <div key={t.id} className="insEntry">
                  <span>
                    <TaskTitle item={t} />
                  </span>
                  <small>
                    {t.data.minutes ? mins(t.data.minutes) : "No estimate"}
                  </small>
                </div>
              ))}
            </details>
          )}
        </section>
      </div>
      <div className="pl-card">
        <div className="pl-tools">
          <h3>Time by list</h3>
          <div className="pl-key">
            <span>Planned</span>
            <span>Recorded</span>
          </div>
        </div>
        {!byList.length && (
          <small>No estimates or time records in this selection.</small>
        )}
        {byList.map((row) => (
          <div className="insList" key={row.name}>
            <div className="pl-tools">
              <span className="pl-line">
                <ListIcon index={lists.indexOf(row.name)} />
                {row.name || "No list"}
              </span>
              <small>
                <Counter value={row.planned} format={mins} /> planned ·{" "}
                <Counter value={row.actual} format={mins} /> recorded
              </small>
            </div>
            <div aria-hidden="true">
              <i style={{ width: (row.planned / longest) * 100 + "%" }} />
              <i style={{ width: (row.actual / longest) * 100 + "%" }} />
            </div>
          </div>
        ))}
      </div>
      <div className="pl-card">
        <div className="pl-tools">
          <h3>Mood and habits</h3>
          <small>All lists and priorities</small>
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

        {habits.length === 0 ? (
          <small>No habits scheduled in either week.</small>
        ) : (
          <>
            <small>
              Each scheduled day counts once when the full goal is met. Today
              stays open until midnight.
            </small>
            {habits.map(
              ({ item, checks, total, missed, pending, goal, previous }) => (
                <section key={item.id} className="insHabit">
                  <div className="pl-tools">
                    <h3>
                      {item.data.icon} {item.title}
                    </h3>
                    <small>
                      {total
                        ? checks + " of " + total + " days"
                        : "Not scheduled"}{" "}
                      · Previous week{" "}
                      {previous.total
                        ? previous.checks + " of " + previous.total
                        : "—"}
                    </small>
                  </div>
                  <div className="insTrack">
                    {days.map(({ date }) => {
                      const count = habitCount(item, date);
                      const state = !habitDue(item, date)
                        ? "Off"
                        : count >= goal
                          ? "Met"
                          : date === today
                            ? "Open"
                            : "Missed";
                      const label =
                        displayDate(date) +
                        " · " +
                        state +
                        (state === "Off" ? "" : " · " + count + " of " + goal);
                      return (
                        <span
                          key={date}
                          role="img"
                          title={label}
                          aria-label={label}
                          data-state={state}
                        >
                          {pretty(date, { weekday: "short" })}{" "}
                          {state === "Off"
                            ? "–"
                            : state === "Met"
                              ? "✓"
                              : count
                                ? count + "/" + goal
                                : state === "Open"
                                  ? "○"
                                  : "×"}
                        </span>
                      );
                    })}
                  </div>
                  <small>
                    {missed.length
                      ? "Missed " + missed.map((d) => pretty(d)).join(", ")
                      : total
                        ? "No missed days"
                        : "No goals this week"}
                    {pending &&
                      " · Today " + habitCount(item, today) + " of " + goal}
                  </small>
                </section>
              ),
            )}
          </>
        )}
      </div>
    </div>
  );
}

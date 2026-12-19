import { Counter } from "./Counter";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { listOptions } from "./EmojiPicker";
import { priorityOptions } from "./Priority";
import { Dropdown } from "./Dropdown";
import { getLists, shift, minutes, type Props } from "./model";
import { useCalendar } from "./CalendarContext";
import { focusDays } from "./insightData";
import { niceScale } from "./SpendingParts";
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
  const days = focusDays(items, end, list, priority);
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
              <div
                className="insBar"
                role="img"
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
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

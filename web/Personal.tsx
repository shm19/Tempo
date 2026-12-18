import { DateTimePicker } from "./DateTimePicker";
import { useState, type ReactNode } from "react";
import { BookHeart, Paperclip, SquarePen } from "lucide-react";
import {
  byDate,
  faces,
  moods,
  journalFor,
  type Draft,
  type Item,
  type Props,
} from "./model";
import { TodayCards } from "./TodayCards";
import { useCalendar } from "./CalendarContext";
export type DailyProps = Props & {
  go: (x: string) => void;
  telegram: boolean;
  help: (s: string, error?: boolean) => void;
  query?: string;
};
export const preference = (items: Item[], today: string): Item | Draft =>
  items.find((x) => x.kind === "settings") || {
    kind: "settings",
    title: "Preferences",
    date: today,
    data: { reminder: "22:00", breakMinutes: 90 },
  };
export function Daily(props: DailyProps) {
  return <TodayCards {...props} />;
}
export { Habits } from "./Habits";
export function Writing({
  items,
  today,
  query = "",
  edit,
  details,
  active,
}: { details?: ReactNode; active?: number } & DailyProps) {
  const { displayDate } = useCalendar();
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
        data-record={x.id}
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
export { Settings } from "./Settings";

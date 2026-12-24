import { useState, useEffect, useMemo } from "react";
import {
  Search,
  X,
  ListChecks,
  BookHeart,
  Target,
  Folder,
  FileText,
} from "lucide-react";
import { type Item } from "./model";
import { useCalendar } from "./CalendarContext";
import type { Calendar } from "./calendar";
import { useQuickDialog } from "./useQuickDialog";
import "./WorkspaceSearch.css";

const types = [
  ["task", "Tasks", ListChecks],
  ["list", "Lists", Folder],
  ["habit", "Habits", Target],
  ["journal", "Journal", BookHeart],
  ["note", "Earlier notes", FileText],
] as const;

const shownPerGroup = 50;
const plain = (text: string) => text.normalize().toLowerCase();
function snippet(text: string, term: string) {
  const line = text.normalize().replace(/\s+/g, " ").trim();
  const at = plain(line).indexOf(term);
  if (at < 0) return "";
  const from = Math.max(0, at - 24);
  const to = at + term.length + 40;
  return (
    (from ? "…" : "") + line.slice(from, to) + (to < line.length ? "…" : "")
  );
}

type Result = { title: string; detail: string; target: Item | string };

function matches(
  items: Item[],
  lists: string[],
  query: string,
  displayDate: Calendar["displayDate"],
) {
  const term = plain(query.trim().replace(/\s+/g, " "));
  const groups = types.map(([kind, label, Icon]) => {
    const results: Result[] = [];
    const inText: Result[] = [];
    const includes = (title: string) => plain(title).includes(term);
    if (term && kind === "list") {
      for (const title of lists)
        if (includes(title)) results.push({ title, detail: "", target: title });
    } else if (term) {
      for (const item of items) {
        if (item.kind !== kind) continue;
        const title =
          item.title.trim() || (kind === "journal" ? "Journal" : "Untitled");
        const { body, note, steps } = item.data;
        const found = includes(title)
          ? ""
          : [body, note, ...(steps ?? []).map((s) => s.title)]
              .map((text) => (text ? snippet(text, term) : ""))
              .find(Boolean);
        if (found === undefined) continue;
        const about =
          kind === "task"
            ? [
                item.data.list,
                item.data.done ? "Completed" : "",
                item.date && displayDate(item.date),
              ]
                .filter(Boolean)
                .join(" · ")
            : kind === "habit"
              ? ""
              : displayDate(item.date);
        const detail = [found, about].filter(Boolean).join(" · ");
        (found ? inText : results).push({ title, detail, target: item });
      }
    }
    results.push(...inText);
    return {
      label,
      Icon,
      total: results.length,
      results: results.slice(0, shownPerGroup),
    };
  });
  return { groups, rows: groups.flatMap((g) => g.results) };
}

export function WorkspaceSearch({
  items,
  lists,
  close,
  select,
}: {
  items: Item[];
  lists: string[];
  close: () => void;
  select: (target: Item | string) => void;
}) {
  const { displayDate } = useCalendar();
  const { dialog, input } = useQuickDialog();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const { groups, rows } = useMemo(
    () => matches(items, lists, query, displayDate),
    [items, lists, query, displayDate],
  );
  const active = Math.min(index, rows.length - 1);
  useEffect(() => {
    document
      .getElementById("match-" + active)
      ?.scrollIntoView?.({ block: "nearest" });
  }, [active, query]);
  let offset = 0;
  return (
    <dialog
      ref={dialog}
      className="quickDialog workspaceSearch"
      aria-label="Search workspace"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="flex">
        <Search />
        <input
          ref={input}
          role="combobox"
          aria-label="Search titles and text"
          aria-controls="workspaceMatches"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? "match-" + active : undefined}
          autoComplete="off"
          placeholder="Search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || active < 0) return;
            if (e.key === "Enter") {
              e.preventDefault();
              select(rows[active].target);
            } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setIndex(
                (active + (e.key === "ArrowDown" ? 1 : -1) + rows.length) %
                  rows.length,
              );
            }
          }}
        />
        <button
          className="iconButton"
          aria-label="Close search"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <div role="listbox" aria-label="Results" id="workspaceMatches">
        {groups.map(
          ({ label, Icon, total, results }) =>
            results.length > 0 && (
              <div role="group" aria-label={label} key={label}>
                <small>
                  {label} ·{" "}
                  {total > results.length
                    ? `first ${results.length} of ${total}`
                    : total}
                </small>
                {results.map(({ target, title, detail }) => {
                  const i = offset++;
                  return (
                    <div
                      role="option"
                      key={typeof target === "string" ? target : target.id}
                      aria-selected={active === i}
                      id={"match-" + i}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => select(target)}
                    >
                      <Icon />
                      <span>{title}</span>
                      {detail && <small>{detail}</small>}
                    </div>
                  );
                })}
              </div>
            ),
        )}
      </div>
      {active < 0 && (
        <div className="searchEmpty">
          <svg aria-hidden="true" viewBox="0 0 164 136" fill="none">
            <path
              fill="var(--paper-deep)"
              d="M18 73C9 49 67 14 112 8c28-4 5 27 20 33 39 16 16 39-9 48-30 10-54 46-81 35-20-8 7-33-15-40Z"
            />
            <path
              stroke="var(--ink-3)"
              strokeDasharray="2 3"
              d="M94 57c5 41 28 56 14 66-12 8-37-5-32-46"
            />
            <g stroke="var(--ink-3)" strokeLinecap="round">
              <path d="M40 93h8m-4-4v8m78-70h6m-3-3v6M52 32l4-4m-4 0 4 4" />
              <circle cx="88" cy="24" r="2" />
            </g>
            {[0, 1].map((side) => (
              <g
                key={side}
                transform={side ? "translate(164 0) scale(-1 1)" : undefined}
              >
                <path fill="var(--olive)" d="m16 86 10-14 21 12-7 15z" />
                <path
                  fill="var(--panel)"
                  stroke="var(--paper-deep)"
                  d="M24 76c8-9 3-21 16-30l15-9c4-2 6 1 4 4l-8 7 15 14-15 16-7 11Z"
                />
                <path
                  stroke="var(--ink-3)"
                  d="m35 61 6-9 10-7m-12 20 6-8 10-8"
                />
                <path fill="var(--rule)" d="M55 49h27v15H55z" />
                <circle
                  cx="64"
                  cy="54"
                  r="17"
                  fill="var(--panel)"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <circle
                  cx="64"
                  cy="54"
                  r="13"
                  fill={side ? "var(--olive-soft)" : "var(--paper-deep)"}
                />
                <path
                  d="m55 60 16-15m-9 19 12-12"
                  stroke="var(--ink-3)"
                  opacity={side ? ".72" : ".18"}
                  strokeWidth="2"
                />
              </g>
            ))}
          </svg>
          <p role="status">
            {query.trim()
              ? "No matches"
              : "Search tasks, lists, habits, journal entries and notes"}
          </p>
        </div>
      )}
      <div className="searchFoot" aria-hidden="true">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> move
        </span>
        <span>
          <kbd>Enter</kbd> open
        </span>
        <span>
          <kbd>Esc</kbd> close
        </span>
      </div>
    </dialog>
  );
}

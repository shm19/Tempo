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
import { displayDate, type Item } from "./model";
import { useQuickDialog } from "./useQuickDialog";
import "./WorkspaceSearch.css";

const types = [
  ["task", "Tasks", ListChecks],
  ["list", "Lists", Folder],
  ["habit", "Habits", Target],
  ["journal", "Journal", BookHeart],
  ["note", "Earlier notes", FileText],
] as const;

type Result = { title: string; detail: string; target: Item | string };

function matches(items: Item[], lists: string[], query: string) {
  const term = query.trim().normalize().toLowerCase();
  const groups = types.map(([kind, label, Icon]) => {
    const results: Result[] = [];
    const includes = (title: string) =>
      title.normalize().toLowerCase().includes(term);
    if (term && kind === "list") {
      for (const title of lists)
        if (includes(title)) results.push({ title, detail: "", target: title });
    } else if (term) {
      for (const item of items) {
        if (item.kind !== kind) continue;
        const title =
          item.title.trim() || (kind === "journal" ? "Journal" : "Untitled");
        if (!includes(title)) continue;
        const detail =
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
        results.push({ title, detail, target: item });
      }
    }
    return { label, Icon, results };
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
  const { dialog, input } = useQuickDialog();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const { groups, rows } = useMemo(
    () => matches(items, lists, query),
    [items, lists, query],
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
          aria-label="Search titles"
          aria-controls="workspaceMatches"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? "match-" + active : undefined}
          autoComplete="off"
          placeholder="Search titles…"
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
        <button aria-label="Close search" onClick={close}>
          <X />
        </button>
      </div>
      <div role="listbox" aria-label="Results" id="workspaceMatches">
        {groups.map(
          ({ label, Icon, results }) =>
            results.length > 0 && (
              <div role="group" aria-label={label} key={label}>
                <small>
                  {label} · {results.length}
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
        <p role="status">
          {query.trim()
            ? "No matching titles"
            : "Tasks, lists, habits, journal entries and earlier notes"}
        </p>
      )}
    </dialog>
  );
}

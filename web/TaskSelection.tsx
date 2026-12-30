import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Sun, Sunrise, Trash2, X } from "lucide-react";
import { DateTimePicker } from "./DateTimePicker";
import { Dropdown } from "./Dropdown";
import { useConfirm } from "./Feedback";
import { listOptions } from "./EmojiPicker";
import { priorityOptions } from "./Priority";
import {
  afterEdit,
  getLists,
  moveToDate,
  shift,
  type Item,
  type Props,
} from "./model";
import type { Controls } from "./TaskActions";

const shown = (open = false) =>
  [
    ...document.querySelectorAll<HTMLElement>(
      ".taskRow[data-record]" + (open ? ":not([data-done])" : ""),
    ),
  ].map((row) => Number(row.dataset.record));
const typing = (target: EventTarget | null) =>
  target instanceof Element &&
  !!target.closest(
    'input:not([type="checkbox"]), textarea, select, [contenteditable]',
  );
export function useTaskSelection(activeId?: number) {
  const [picked, pick] = useState<ReadonlySet<number>>(new Set());
  const anchor = useRef<number | undefined>(undefined);
  const base = useRef<ReadonlySet<number>>(picked);
  function clear() {
    base.current = new Set();
    pick(new Set());
  }
  function start(id: number) {
    anchor.current = id;
    clear();
  }
  function extend(id: number) {
    const rows = shown();
    let from = rows.indexOf(anchor.current ?? activeId ?? id);
    const to = rows.indexOf(id);
    if (from < 0) from = to;
    anchor.current = rows[from];
    pick(
      new Set([
        ...base.current,
        ...rows.slice(Math.min(from, to), Math.max(from, to) + 1),
      ]),
    );
  }
  function toggle(id: number) {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    anchor.current = id;
    base.current = next;
    pick(next);
  }
  const active = picked.size > 0;
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        typing(e.target) ||
        document.querySelector(
          "dialog[open], .tsPopup, .taskActionMenu, .pickerMenu, .filterMenu",
        )
      )
        return;
      if (e.key === "Escape" && active) {
        e.preventDefault();
        base.current = new Set();
        pick(base.current);
      } else if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "a"
      ) {
        const rows = shown(true);
        if (!rows.length) return;
        e.preventDefault();
        base.current = new Set(rows);
        pick(base.current);
      }
    }
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [active]);
  return { picked, start, extend, toggle, clear };
}

export type Bulk = {
  putMany?: (items: Item[], message: string) => Promise<void>;
  removeMany?: (items: Item[]) => Promise<void>;
};
export function SelectionBar({
  tasks,
  options,
  clear,
}: {
  tasks: Item[];
  options: Pick<Props, "items" | "today"> &
    Pick<Controls, "activeId" | "leave"> &
    Bulk;
  clear: () => void;
}) {
  const { today, activeId, leave, putMany, removeMany } = options;
  const ask = useConfirm();
  const ended = useRef(clear);
  useEffect(() => () => ended.current(), []);
  const latest = useRef(tasks);
  useLayoutEffect(() => {
    latest.current = tasks;
  });
  const count = tasks.length + (tasks.length === 1 ? " task" : " tasks");
  function settle(next: (tasks: Item[], saved?: Item) => void) {
    const run = (saved?: Item) => next(latest.current, saved);
    if (leave && tasks.some((t) => t.id === activeId)) leave(run);
    else run();
  }
  function change(edit: (t: Item) => Item, message: string) {
    settle(
      (tasks, saved) =>
        void putMany?.(
          tasks.map((t) => afterEdit(t, edit(t), saved)),
          message,
        ),
    );
  }
  const schedule = (date: string, name: string) =>
    change((t) => moveToDate(t, date), "Moved " + count + " to " + name);
  return (
    <div
      className="selectionBar"
      role="toolbar"
      aria-label="Change selected tasks"
    >
      <span role="status">{count} selected</span>
      <button type="button" onClick={() => schedule(today, "today")}>
        <Sun />
        Today
      </button>
      <button
        type="button"
        onClick={() => schedule(shift(today, 1), "tomorrow")}
      >
        <Sunrise />
        Tomorrow
      </button>
      <span className="selectionDate">
        <DateTimePicker
          kind="date"
          label="Date for selected tasks"
          display="Date"
          value=""
          onChange={(date) => schedule(date, "another date")}
        />
      </span>
      <Dropdown
        compact
        label="Priority"
        value=""
        options={priorityOptions}
        onChange={(value) =>
          change(
            (t) => ({ ...t, data: { ...t.data, priority: Number(value) } }),
            "Changed the priority of " + count,
          )
        }
      />
      <Dropdown
        compact
        label="List"
        value=""
        options={listOptions(getLists(options.items))}
        onChange={(list) =>
          change(
            (t) => ({ ...t, data: { ...t.data, list } }),
            "Moved " + count + " to " + list,
          )
        }
      />
      <button
        type="button"
        disabled={tasks.every((t) => t.data.done)}
        onClick={() => {
          change(
            (t) => ({ ...t, data: { ...t.data, done: true } }),
            "Completed " + count,
          );
          clear();
        }}
      >
        <Check />
        Complete
      </button>
      <button
        type="button"
        className="red"
        onClick={() =>
          ask({
            title: "Delete " + count + "?",
            description:
              "You can undo this for an hour, until Tempo is reloaded.",
            action: "Delete",
            accept: () =>
              settle((tasks, saved) => {
                clear();
                void removeMany?.(
                  tasks.map((t) => (saved?.id === t.id ? saved : t)),
                );
              }),
          })
        }
      >
        <Trash2 />
        Delete
      </button>
      <button type="button" aria-label="Clear selection" onClick={clear}>
        <X />
      </button>
    </div>
  );
}

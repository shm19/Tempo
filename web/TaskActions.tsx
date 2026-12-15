import { useLayoutEffect, useRef, useState } from "react";
import {
  Copy,
  Pin,
  Play,
  ListPlus,
  Trash2,
  FolderInput,
  Check,
} from "lucide-react";
import { DateShortcuts, TaskSchedule } from "./TaskSchedule";
import { Dropdown } from "./Dropdown";
import { levels, priorityNames, PriorityFlag } from "./Priority";
import { reschedule, getLists, type Item, type Props } from "./model";
import "./TaskActions.css";

export type Target = {
  item: Item;
  left: number;
  top: number;
  trigger: HTMLElement;
};
export type Controls = {
  activeId?: number;
  leave?: () => boolean;
  remove?: (item: Item) => Promise<void>;
  start?: (id: number) => void;
  help: (message: string) => void;
};
export function TaskActions({
  target,
  close,
  options,
}: {
  target: Target;
  close: () => void;
  options: Props & Controls;
}) {
  const { item: t, left, top, trigger } = target,
    d = t.data;
  const root = useRef<HTMLDivElement>(null);
  const [adding, add] = useState(false);
  const [step, type] = useState("");
  const { put, help, today, remove, start, activeId, leave } = options;
  const closeRef = useRef(close);
  useLayoutEffect(() => {
    closeRef.current = close;
  });
  useLayoutEffect(() => {
    const menu = root.current!;
    const place = () => {
      menu.style.left =
        Math.max(8, Math.min(left, window.innerWidth - menu.offsetWidth - 8)) +
        "px";
      menu.style.top =
        Math.max(8, Math.min(top, window.innerHeight - menu.offsetHeight - 8)) +
        "px";
    };
    const outside = (e: Event) => {
      if (e.target instanceof Node && !menu.contains(e.target))
        closeRef.current();
    };
    place();
    const observer = window.ResizeObserver ? new ResizeObserver(place) : null;
    observer?.observe(menu);
    menu.focus({ preventScroll: true });
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    document.addEventListener("scroll", outside, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
      document.removeEventListener("scroll", outside, true);
    };
  }, [left, top]);
  function finish() {
    close();
    trigger.focus({ preventScroll: true });
  }
  function ready() {
    finish();
    return activeId !== t.id || !leave || leave();
  }
  function save(item: Item) {
    if (ready()) void put(item).catch((e) => help(String(e)));
  }
  function change(data: Item["data"]) {
    save({ ...t, data: { ...d, ...data } });
  }
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="group"
      aria-label={"Actions for " + t.title}
      className="taskActionMenu"
      onContextMenu={(e) => e.preventDefault()}
      onKeyDownCapture={(e) => {
        if (
          e.target instanceof Element &&
          e.target.closest('.tsPopup,[role="combobox"][aria-expanded="true"]')
        )
          return;
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          finish();
        }
        if (
          (e.key === "ArrowDown" || e.key === "ArrowUp") &&
          !(e.target instanceof HTMLInputElement) &&
          !root.current?.querySelector(".tsPopup")
        ) {
          e.preventDefault();
          e.stopPropagation();
          const nodes = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>(
              "button:not(:disabled)",
            ),
          );
          const i = nodes.indexOf(document.activeElement as HTMLButtonElement);
          nodes[
            i < 0
              ? e.key === "ArrowDown"
                ? 0
                : nodes.length - 1
              : (i + (e.key === "ArrowDown" ? 1 : -1) + nodes.length) %
                nodes.length
          ]?.focus();
        }
      }}
    >
      <small>Date</small>
      <div className="actionStrip">
        <DateShortcuts
          today={today}
          onPick={(date) =>
            save(
              reschedule({
                ...t,
                date,
                data: {
                  ...d,
                  monthDay: date === t.date ? d.monthDay : undefined,
                },
              }),
            )
          }
        />
        <TaskSchedule
          value={t}
          onChange={(x) => save({ ...t, date: x.date, data: x.data })}
        />
      </div>
      <small>Priority</small>
      <div className="actionStrip">
        {levels.map((level) => (
          <button
            type="button"
            key={level}
            title={priorityNames[level]}
            aria-label={priorityNames[level] + " priority"}
            aria-pressed={(d.priority || 0) === level}
            onClick={() => change({ priority: level })}
          >
            <PriorityFlag level={level} />
          </button>
        ))}
      </div>
      <hr />
      {adding ? (
        <form
          className="flex"
          onSubmit={(e) => {
            e.preventDefault();
            if (step.trim())
              change({
                steps: [
                  ...(d.steps || []),
                  { title: step.trim(), done: false },
                ],
              });
          }}
        >
          <input
            autoFocus
            aria-label="Checklist item"
            placeholder="Checklist item"
            value={step}
            onChange={(e) => type(e.target.value)}
          />
          <button aria-label="Add item" disabled={!step.trim()}>
            <Check />
          </button>
        </form>
      ) : (
        <button onClick={() => add(true)}>
          <ListPlus />
          Add subtask
        </button>
      )}
      <button onClick={() => change({ pinned: !d.pinned })}>
        <Pin />
        {d.pinned ? "Unpin" : "Pin"}
      </button>
      <div className="moveTask">
        <FolderInput />
        <span>Move to</span>
        <Dropdown
          compact
          label="Move to"
          value={d.list || "Inbox"}
          options={getLists(options.items).map((label) => ({
            value: label,
            label,
          }))}
          onChange={(list) => change({ list })}
        />
      </div>
      {start && (
        <button
          onClick={() => {
            finish();
            if (!leave || leave()) start(t.id);
          }}
        >
          <Play />
          Start focus
        </button>
      )}
      <hr />
      <button
        onClick={() => {
          finish();
          void put({
            kind: "task",
            title: t.title + " (copy)",
            date: t.date,
            data: {
              ...d,
              done: false,
              reminder: undefined,
              lead: undefined,
              steps: d.steps?.map((s) => ({ ...s, done: false })),
            },
          })
            .then(() => help("Task duplicated"))
            .catch((e) => help(String(e)));
        }}
      >
        <Copy />
        Duplicate
      </button>
      {remove && (
        <button
          className="red"
          onClick={() => {
            if (confirm("Delete “" + t.title + "”?") && ready())
              void remove(t).catch((e) => help(String(e)));
          }}
        >
          <Trash2 />
          Delete task
        </button>
      )}
    </div>
  );
}

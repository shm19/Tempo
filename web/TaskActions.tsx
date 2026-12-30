import type { Proceed } from "./Autosave";
import { useConfirm } from "./Feedback";
import { useLayoutEffect, useRef, useState } from "react";
import {
  Copy,
  Pin,
  Play,
  ListPlus,
  Trash2,
  FolderInput,
  Check,
  CalendarX,
  ChevronRight,
  Search,
} from "lucide-react";
import { DateShortcuts } from "./DateTimePicker";
import { TaskSchedule } from "./TaskSchedule";

import { levels, priorityNames, PriorityFlag } from "./Priority";
import {
  afterEdit,
  clearTaskDate,
  reschedule,
  getLists,
  type Item,
  type Props,
} from "./model";
import "./TaskActions.css";

export type Target = {
  item: Item;
  left: number;
  top: number;
  trigger: HTMLElement;
};
export type Controls = {
  activeId?: number;
  leave?: (next: Proceed) => void;
  remove?: (item: Item) => Promise<void>;
  start?: (id: number) => void;
  help: (message: string, error?: boolean) => void;
};
export function TaskActions({
  target,
  ListIcon,
  close,
  options,
}: {
  target: Target;
  ListIcon: React.ComponentType<{ index: number }>;
  close: () => void;
  options: Props & Controls;
}) {
  const { item: t, left, top, trigger } = target,
    d = t.data;
  const [moving, move] = useState(false);
  const [query, search] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const moveButton = useRef<HTMLButtonElement>(null);
  const flyout = useRef<HTMLDivElement>(null);
  const destinations = getLists(options.items)
    .map((name, index) => ({ name, index }))
    .filter((o) => o.name.toLowerCase().includes(query.trim().toLowerCase()));
  function dismissMove() {
    move(false);
    search("");
  }
  function showMove() {
    move(true);
  }
  useLayoutEffect(() => {
    if (!moving) return;
    const panel = flyout.current!,
      button = moveButton.current!,
      menu = root.current!;
    function place() {
      const rect = menu.getBoundingClientRect();
      const x =
        rect.right + panel.offsetWidth + 8 <= window.innerWidth
          ? rect.right
          : rect.left - panel.offsetWidth >= 8
            ? rect.left - panel.offsetWidth
            : Math.min(rect.left, window.innerWidth - panel.offsetWidth - 8);
      panel.style.left = Math.max(8, x) + "px";
      panel.style.top =
        Math.max(
          8,
          Math.min(
            button.getBoundingClientRect().top,
            window.innerHeight - panel.offsetHeight - 8,
          ),
        ) + "px";
    }
    place();
    const observer = window.ResizeObserver ? new ResizeObserver(place) : null;
    observer?.observe(panel);
    window.addEventListener("resize", place);
    menu.addEventListener("scroll", place);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
      menu.removeEventListener("scroll", place);
    };
  }, [moving]);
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
  const ask = useConfirm();
  function ready(next: Proceed) {
    if (activeId === t.id && leave) leave(next);
    else next();
  }
  function save(item: Item) {
    finish();
    ready(
      (saved) =>
        void put(afterEdit(t, item, saved)).catch((e) => help(String(e), true)),
    );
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
      onPointerMove={(e) => {
        if (
          moving &&
          e.pointerType === "mouse" &&
          e.target !== e.currentTarget &&
          e.target instanceof Element &&
          !e.target.closest(".moveTask,.moveFlyout")
        )
          dismissMove();
      }}
      onPointerDown={(e) => {
        if (
          moving &&
          e.target instanceof Element &&
          !e.target.closest(".moveTask,.moveFlyout")
        )
          dismissMove();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDownCapture={(e) => {
        if (
          moving &&
          e.target instanceof Element &&
          e.target.closest(".moveFlyout,.moveTask")
        ) {
          if (
            e.key === "Escape" ||
            (e.key === "ArrowLeft" && !(e.target instanceof HTMLInputElement))
          ) {
            e.preventDefault();
            e.stopPropagation();
            dismissMove();
            moveButton.current?.focus();
            return;
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            e.stopPropagation();
            const nodes = Array.from(
              flyout.current!.querySelectorAll<HTMLElement>("input,button"),
            );
            const i = nodes.indexOf(document.activeElement as HTMLElement);
            nodes[
              (Math.max(0, i) +
                (e.key === "ArrowDown" ? 1 : -1) +
                nodes.length) %
                nodes.length
            ]?.focus();
          }
          return;
        }
        if (e.key === "ArrowRight" && e.target === moveButton.current) {
          e.preventDefault();
          showMove();
          return;
        }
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
              "button:not(.moveFlyout button):not(:disabled)",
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
        <button
          type="button"
          aria-label="Clear date"
          title="Clear date"
          onClick={() => save(clearTaskDate(t))}
        >
          <CalendarX />
        </button>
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
            if (!step.trim()) return;
            finish();
            ready(
              (current = t) =>
                void put({
                  ...current,
                  data: {
                    ...current.data,
                    steps: [
                      ...(current.data.steps || []),
                      { title: step.trim(), done: false },
                    ],
                  },
                }).catch((e) => help(String(e), true)),
            );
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
      <button
        ref={moveButton}
        className="moveTask"
        aria-expanded={moving}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") showMove();
        }}
        onClick={() => {
          showMove();
          flyout.current?.querySelector("input")?.focus();
        }}
      >
        <FolderInput />
        Move to
        <ChevronRight />
      </button>
      {moving && (
        <div
          role="group"
          aria-label="Choose destination"
          className="moveFlyout"
          ref={flyout}
        >
          <label>
            <Search />
            <input
              type="search"
              autoFocus
              aria-label="Search lists"
              placeholder="Search"
              value={query}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.nativeEvent.isComposing &&
                  destinations.length
                ) {
                  e.preventDefault();
                  flyout.current?.querySelector("button")?.click();
                }
              }}
            />
          </label>
          <div>
            {destinations.map(({ name, index }) => (
              <button
                key={name}
                aria-pressed={name === d.list}
                onClick={() =>
                  name === d.list ? finish() : change({ list: name })
                }
              >
                <ListIcon index={index} />
                <span>{name}</span>
                {name === d.list && <Check />}
              </button>
            ))}
            {!destinations.length && <small>No matching lists</small>}
          </div>
        </div>
      )}
      {start && (
        <button
          onClick={() => {
            finish();
            if (leave) leave(() => start(t.id));
            else start(t.id);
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
            .catch((e) => help(String(e), true));
        }}
      >
        <Copy />
        Duplicate
      </button>
      {remove && (
        <button
          className="red"
          onClick={() => {
            finish();
            ask({
              title: "Delete this task?",
              description:
                "“" +
                t.title +
                "” will be deleted. You can undo this for an hour, until Tempo is reloaded.",
              action: "Delete",
              accept: () =>
                ready(
                  (saved) =>
                    void remove(saved ?? t).catch((e) => help(String(e), true)),
                ),
            });
          }}
        >
          <Trash2 />
          Delete task
        </button>
      )}
    </div>
  );
}

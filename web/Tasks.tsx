import { wallNow } from "./clock";
import type { ListChange } from "./lists";
import { Disclosure, stored } from "./Disclosure";
import { SortedGroup } from "./SortedGroup";
import { Counter } from "./Counter";
import { QuickShell } from "./QuickShell";
import { ListIcon, listOptions, TaskTitle } from "./EmojiPicker";
import { type useTaskDrag } from "./taskDrag";
import "./Tasks.css";

import { Alert } from "./Feedback";
import { TaskActions, type Target, type Controls } from "./TaskActions";

import { Dropdown } from "./Dropdown";
import { SelectionBar, useTaskSelection, type Bulk } from "./TaskSelection";
import { Priority, PriorityFlag, priorityNames } from "./Priority";
import { useMemo, useRef, useEffect, useState, type Ref } from "react";
import {
  X,
  Repeat,
  CornerDownLeft,
  CalendarClock,
  Pin,
  Bell,
  Paperclip,
  FileText,
  ListChecks,
  Clock3,
  ArrowRight,
  ListFilter,
  ListFilterPlus,
} from "lucide-react";
import {
  onToday,
  getLists,
  minutes,
  newTask,
  type Props,
  type Item,
  type SmartList,
} from "./model";
import { useCalendar } from "./CalendarContext";
import { recognize } from "./parse";
import { DateTimePicker } from "./DateTimePicker";
import { CaptureField, composing } from "./CaptureField";
import { dropToken, extractTokens, useTokenMenu } from "./TokenMenu";
import { FilterMenu } from "./FilterMenu";
import { TaskFilterControls, priorityChoices } from "./TaskFilterControls";
import { SaveSmartForm } from "./SaveSmartForm";
import { EmptyState } from "./EmptyState";
import { addDateFor, describeFilter } from "./smartLists";
import {
  blankFilter,
  cleanFilter,
  defaultFilter,
  dueOptions,
  filterKey,
  loadFilter,
  matchesFilter,
  saveFilter,
  sortOptions,
  sortTasks,
  type TaskFilter,
} from "./taskFilter";
type PickedDate = { date: string; typed: string };
export type CaptureDraft = {
  title: string;
  priority: number;
  list: string;
  picked: PickedDate | null;
};
type TaskProps = Props &
  Controls &
  Bulk & {
    draftCache?: Map<string, CaptureDraft>;
    listChange?: ListChange;
    taskDrag?: ReturnType<typeof useTaskDrag>;
    quickInput?: Ref<HTMLInputElement>;
    announce?: (item: Item, detail?: string) => void;
    page: string;
    go?: (target: string) => void;
    openTomorrow?: () => void;
    list?: string;
    query?: string;
    filter?: TaskFilter;
    smart?: SmartList;
    editingSmart?: boolean;
    setEditingSmart?: (on: boolean) => void;
    changeSmart?: (id: string, filter: TaskFilter) => void;
    saveSmart?: (name: string, icon: string, filter: TaskFilter) => void;
    smartNameOk?: (name: string) => boolean;
  };
export function QuickDialog({
  close,
  ...props
}: TaskProps & { close: () => void }) {
  const [pending, wait] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <QuickShell
      title="Quick capture"
      saving="Saving task…"
      pending={pending}
      input={input}
      close={close}
    >
      <Capture
        {...props}
        quickInput={input}
        put={async (x) => {
          wait(true);
          try {
            return await props.put(x);
          } finally {
            wait(false);
          }
        }}
        onSaved={() => {
          if (input.current?.isConnected) close();
        }}
        edit={(draft, opened) =>
          props.edit(draft, () => {
            opened?.();
            close();
          })
        }
      />
    </QuickShell>
  );
}
export function Capture({
  today,
  items,
  list,
  edit,
  put,
  help,
  quickInput,
  onSaved,
  draftCache,
  page,
  announce,
  inline,
  filter,
  visible,
}: TaskProps & {
  onSaved?: () => void;
  inline?: boolean;
  visible?: (x: Item) => boolean;
}) {
  const { displayDate, taskDate, system } = useCalendar();
  const [error, fail] = useState("");
  const cacheKey = list ?? "";
  const defaults = newTask(
    items,
    today,
    inline ? (list ?? filter?.lists[0] ?? "Inbox") : list,
  );
  if (inline && filter?.prio) defaults.data.priority = Number(filter.prio);
  const draft = draftCache?.get(cacheKey);
  const [picked, pick] = useState<PickedDate | null>(draft?.picked ?? null);
  const defaultDay =
    picked?.date ??
    (inline
      ? (addDateFor(filter, today) ?? (page === "Today" ? today : ""))
      : defaults.date);
  const [note, describe] = useState<string | null>(null);
  const noteBox = useRef<HTMLTextAreaElement>(null);
  const field = useRef<HTMLInputElement | null>(null);
  const [priority, setPriority] = useState(
      draft?.priority ?? defaults.data.priority ?? 0,
    ),
    [title, type] = useState(draft?.title ?? ""),
    [selected, choose] = useState(draft?.list || defaults.data.list || "Inbox"),
    [saving, save] = useState(false);
  useEffect(() => {
    if (title)
      draftCache?.set(cacheKey, { title, priority, list: selected, picked });
    else draftCache?.delete(cacheKey);
  }, [draftCache, cacheKey, title, priority, selected, picked]);
  const lists = useMemo(() => getLists(items), [items]);
  const tokens = useMemo(() => extractTokens(title, lists), [title, lists]);
  const chosenList =
    tokens.list ??
    (lists.includes(selected) ? selected : (defaults.data.list ?? "Inbox"));
  const chosenPriority = tokens.priority ?? priority;
  const clean = tokens.title;
  const menu = useTokenMenu({
    title,
    set: type,
    field,
    lists,
    list: chosenList,
    priority: chosenPriority,
  });
  const read = (day: string, keepDate = false) =>
    recognize(clean, chosenList, wallNow(), day, system, keepDate);
  const typed = read(defaultDay);
  const base =
    picked && typed.date === picked.typed ? read(defaultDay, true) : typed;
  const withPriority = chosenPriority
    ? { ...base, data: { ...base.data, priority: chosenPriority } }
    : base;
  const parsed = note?.trim()
    ? { ...withPriority, data: { ...withPriority.data, body: note.trim() } }
    : withPriority;
  const d = parsed.data;
  const changed =
    !inline &&
    clean &&
    (parsed.date !== today ||
      parsed.title !== clean ||
      d.time ||
      d.due ||
      d.minutes ||
      d.reminder);
  const submit = async () => {
    if (!clean || saving) return;
    fail("");
    save(true);
    try {
      const saved = await put(parsed);
      draftCache?.delete(cacheKey);
      setPriority(defaults.data.priority ?? 0);
      choose(defaults.data.list || "Inbox");
      type("");
      describe(null);
      pick(null);
      if (inline) field.current?.focus();
      onSaved?.();
      if (inline && announce)
        announce(
          saved,
          (
            visible
              ? !visible(saved)
              : page === "Today" && !onToday(saved, today)
          )
            ? saved.date
              ? "Scheduled for " + displayDate(saved.date)
              : "Added to " + chosenList + " without a date"
            : undefined,
        );
      else if (!parsed.date) help("Added to " + chosenList + " without a date");
      else if (parsed.date > today)
        help("Scheduled for " + displayDate(parsed.date));
    } catch (e) {
      fail(String(e));
    } finally {
      save(false);
    }
  };
  const day = parsed.date ? taskDate(parsed.date, today) : "No date";
  const datePicker = (
    <span className="dateChip">
      <DateTimePicker
        kind="date"
        clearable
        label={"Date: " + day}
        display={day + (d.time ? " " + d.time : "")}
        value={parsed.date}
        onChange={(date) => pick({ date, typed: read(date).date })}
      />
    </span>
  );
  return (
    <CaptureField
      className={inline ? "inlineAdd" : undefined}
      value={title}
      set={type}
      submit={submit}
      label={inline ? "Add task" : "Quick task"}
      placeholder={inline ? "Add task" : "Add a task…"}
      disabled={saving}
      details={
        inline
          ? {
              label: "Add task with details",
              open: () =>
                edit({
                  ...defaults,
                  date: defaultDay,
                  data: {
                    ...defaults.data,
                    list: chosenList,
                    priority: chosenPriority,
                  },
                }),
            }
          : undefined
      }
      inputRef={(node) => {
        field.current = node;
        if (typeof quickInput === "function") quickInput(node);
        else if (quickInput)
          (quickInput as { current: HTMLInputElement | null }).current = node;
      }}
      inputProps={menu.inputProps}
      onKeyDown={(e) => {
        menu.onKeyDown(e);
        if (e.defaultPrevented || !inline) return;
        if (e.key === "Escape") {
          type("");
          describe(null);
        } else if (e.key === "Enter" && e.shiftKey && !composing(e)) {
          e.preventDefault();
          describe(note ?? "");
          requestAnimationFrame(() => noteBox.current?.focus());
        }
      }}
      trailing={
        inline ? (
          datePicker
        ) : (
          <>
            <Priority
              small
              disabled={saving}
              value={chosenPriority}
              change={(p) => {
                setPriority(p);
                type(dropToken(title, lists, "!"));
              }}
            />
            {datePicker}
            <Dropdown
              compact
              label="Task list"
              value={chosenList}
              disabled={saving}
              onChange={(name) => {
                choose(name);
                type(dropToken(title, lists, "~"));
              }}
              options={listOptions(lists)}
            />
            <button aria-label="Add task" disabled={saving || !clean}>
              <CornerDownLeft />
            </button>
          </>
        )
      }
    >
      {menu.menu}
      {inline && note !== null && (
        <textarea
          ref={noteBox}
          aria-label="Task description"
          placeholder="Description"
          rows={2}
          value={note}
          readOnly={saving}
          onChange={(e) => describe(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              type("");
              describe(null);
              field.current?.focus();
            } else if (e.key === "Enter" && !e.shiftKey && !composing(e)) {
              e.preventDefault();
              field.current?.form?.requestSubmit();
            }
          }}
        />
      )}
      {error && <Alert error>{error}</Alert>}
      {changed && (
        <button
          className="parsed flex wrap"
          disabled={saving}
          onClick={() => {
            edit(parsed, () => {
              setPriority(defaults.data.priority ?? 0);
              choose(defaults.data.list || "Inbox");
              type("");
              pick(null);
            });
          }}
        >
          <CalendarClock />
          {[
            d.minutes && minutes(d.minutes),
            d.due && "Due " + displayDate(d.due),
            d.reminder && "Remind " + d.reminder.replace("T", " "),
          ]
            .filter(Boolean)
            .join(" · ")}{" "}
          <b>Edit details</b>
        </button>
      )}
    </CaptureField>
  );
}
function TaskGroup({
  title,
  rows: given,
  idx,
  options,
  expandDone,
  manual,
  openActions,
  tone,
  startClosed,
  selection,
}: {
  selection: ReturnType<typeof useTaskSelection>;
  tone?: string;
  startClosed?: boolean;
  openActions: (target: Target) => void;
  title: string;
  rows: Item[];
  idx: number;
  options: TaskProps;
  manual: () => void;
  expandDone: boolean;
}) {
  const { taskDate } = useCalendar();
  const { today, edit, put, help } = options;
  const destinations = useMemo(
    () => listOptions(getLists(options.items)),
    [options.items],
  );
  const mixedGroup = idx === -3 ? given : undefined;
  const press = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const cancelPress = () => {
    window.clearTimeout(press.current);
    press.current = undefined;
  };
  useEffect(() => cancelPress, []);
  const memory =
    "tempo.completed." + options.page + "." + (options.list ?? "all");
  const remembered = stored.get(memory);
  const [closed, collapse] = useState(
    idx === -2 &&
      !expandDone &&
      (remembered === "closed" || (remembered === null && !!startClosed)),
  );
  const rows =
    idx === -2
      ? [...given].sort(
          (a, b) =>
            Number(!!b.data.completedOn) - Number(!!a.data.completedOn) ||
            (b.data.completedOn ?? "").localeCompare(
              a.data.completedOn ?? "",
            ) ||
            b.id - a.id,
        )
      : given;
  if (!rows.length) return null;
  return (
    <SortedGroup sequence={rows.map((t) => t.id).join(",")}>
      <Disclosure
        {...(idx >= 0 ? options.taskDrag?.listTarget(title) : {})}
        className={"groupLabel" + (tone ? " " + tone : "")}
        open={!closed}
        onClick={() => {
          if (idx === -2) stored.set(memory, closed ? "open" : "closed");
          collapse(!closed);
        }}
      >
        {idx === -1 ? <Pin /> : idx >= 0 && <ListIcon index={idx} />}
        {title}
        <small>
          <Counter value={rows.length} />
        </small>
      </Disclosure>
      {!closed &&
        rows.map((t, index) => {
          const d = t.data;
          function openAt(trigger: HTMLElement, left?: number, top?: number) {
            const rect = trigger.getBoundingClientRect();
            openActions({
              item: t,
              left: left ?? rect.left,
              top: top ?? rect.bottom,
              trigger,
            });
          }
          return (
            <div
              key={t.id}
              className="taskRow"
              data-done={idx === -2 || undefined}
              data-record={t.id}
              {...options.taskDrag?.row(t, manual, mixedGroup)}
              onContextMenu={(e) => {
                e.preventDefault();
                cancelPress();
                const trigger =
                  e.currentTarget.querySelector<HTMLButtonElement>(
                    ".taskName",
                  )!;
                if (!e.clientX && !e.clientY) openAt(trigger);
                else openAt(trigger, e.clientX, e.clientY);
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "ContextMenu" ||
                  (e.key === "F10" && e.shiftKey)
                ) {
                  e.preventDefault();
                  openAt(e.target as HTMLElement);
                }
              }}
              data-selected={options.activeId === t.id}
              data-picked={selection.picked.has(t.id) || undefined}
              data-level={d.priority || 0}
            >
              <input
                type="checkbox"
                aria-label={
                  d.done
                    ? "Mark " + t.title + " not done"
                    : "Complete " + t.title
                }
                checked={!!d.done}
                onChange={() => {
                  const change = (current: Item = t) =>
                    void put({
                      ...current,
                      data: { ...current.data, done: !d.done },
                    }).catch((e) => help(String(e), true));
                  if (options.activeId === t.id && options.leave)
                    options.leave(change);
                  else change();
                }}
              />
              <button
                className="taskName"
                aria-keyshortcuts="Shift+F10 Alt+ArrowUp Alt+ArrowDown Shift+ArrowUp Shift+ArrowDown"
                aria-pressed={
                  selection.picked.size ? selection.picked.has(t.id) : undefined
                }
                onMouseDown={(e) => {
                  if (e.shiftKey) e.preventDefault();
                }}
                onKeyDown={(e) => {
                  if (
                    e.shiftKey &&
                    !e.altKey &&
                    ["ArrowUp", "ArrowDown"].includes(e.key)
                  ) {
                    e.preventDefault();
                    const names = [
                      ...document.querySelectorAll<HTMLElement>(
                        ".taskRow .taskName",
                      ),
                    ];
                    const next =
                      names[
                        names.indexOf(e.currentTarget) +
                          (e.key === "ArrowDown" ? 1 : -1)
                      ];
                    if (!next) return;
                    if (!selection.picked.size) selection.start(t.id);
                    selection.extend(
                      Number(
                        next.closest<HTMLElement>(".taskRow")!.dataset.record,
                      ),
                    );
                    next.focus();
                    return;
                  }
                  if (!e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key))
                    return;
                  e.preventDefault();
                  const down = e.key === "ArrowDown";
                  const target = rows[index + (down ? 1 : -1)];
                  if (target)
                    options.taskDrag?.place(
                      t,
                      target,
                      down,
                      manual,
                      mixedGroup,
                    );
                }}
                onPointerDown={(e) => {
                  held.current = false;
                  cancelPress();
                  if (e.pointerType !== "touch") return;
                  const button = e.currentTarget,
                    x = e.clientX,
                    y = e.clientY;
                  press.current = window.setTimeout(() => {
                    held.current = true;
                    openAt(button, x, y);
                  }, 500);
                }}
                onPointerUp={cancelPress}
                onPointerCancel={cancelPress}
                onPointerLeave={cancelPress}
                onClick={(e) => {
                  if (held.current && e.detail > 0) {
                    held.current = false;
                    return;
                  }
                  if (e.shiftKey) return selection.extend(t.id);
                  if (e.metaKey || e.ctrlKey) return selection.toggle(t.id);
                  selection.start(t.id);
                  edit(t);
                }}
              >
                <span className={d.done ? "completed" : ""}>
                  <TaskTitle item={t} />
                </span>
                {!!d.priority && (
                  <span className={"priorityChip level" + d.priority}>
                    <PriorityFlag level={d.priority} />
                    <span aria-hidden="true">{priorityNames[d.priority]}</span>
                  </span>
                )}
                <span className="meta">
                  {d.body?.trim() && (
                    <FileText aria-label="Has note" role="img" />
                  )}
                  {!!d.steps?.length && (
                    <>
                      <ListChecks />
                      {d.steps.filter((x) => x.done).length}/{d.steps.length}
                    </>
                  )}
                  {!!d.media?.length && <Paperclip />}
                  {d.repeat && (
                    <Repeat aria-label={"Repeats " + d.repeat} role="img" />
                  )}
                  {d.reminder && <Bell />}
                  {d.due && (
                    <span className={!d.done && d.due < today ? "red" : ""}>
                      Due {taskDate(d.due, today)}
                    </span>
                  )}
                  {t.date !== today && t.date !== d.due && (
                    <span
                      className={
                        !d.done && !!t.date && t.date < today ? "red" : ""
                      }
                    >
                      {!!t.date && t.date < today && !d.done
                        ? "Scheduled "
                        : ""}
                      {taskDate(t.date, today)}
                    </span>
                  )}
                  {d.time && <span>{d.time}</span>}
                  {d.minutes && (
                    <>
                      <Clock3 />
                      {minutes(d.minutes)}
                    </>
                  )}
                  {idx < 0 && !options.list && (
                    <span className="listTag" dir="auto">
                      {d.list || "Inbox"}
                    </span>
                  )}
                </span>
              </button>
              {idx === -2 && d.completedOn && (
                <small className="doneDate">
                  {taskDate(d.completedOn, today)}
                </small>
              )}
              <Dropdown
                compact
                iconOnly
                label={"Move " + t.title + " to list"}
                value={d.list || "Inbox"}
                options={destinations}
                onChange={(list) => {
                  if (list === d.list) return;
                  const change = (current: Item = t) =>
                    void put({ ...current, data: { ...current.data, list } })
                      .then(() => help("Moved to " + list))
                      .catch((e) => help(String(e), true));
                  if (options.activeId === t.id && options.leave)
                    options.leave(change);
                  else change();
                }}
              />
            </div>
          );
        })}
    </SortedGroup>
  );
}
export function Tasks(props: TaskProps) {
  return (
    <TasksView
      key={filterKey(props.page ?? "", props.list, props.smart?.id)}
      {...props}
    />
  );
}
const smartEmptyTitle: Record<string, string> = {
  overdue: "Nothing overdue",
  today: "Nothing due today",
  tomorrow: "Nothing due tomorrow",
  week: "Nothing due in the next 7 days",
  none: "No undated tasks",
};
function TasksView(props: TaskProps) {
  const [target, openActions] = useState<Target>();
  const selection = useTaskSelection(props.activeId);

  const { items, today, page, list, query = "", smart } = props,
    lists = getLists(items);
  const key = filterKey(page ?? "", list, smart?.id);
  const [savingSmart, setSavingSmart] = useState(false);
  const base = defaultFilter(page ?? "");
  const [saved, setSaved] = useState(() => loadFilter(key, lists, base));
  const [seenChange, seeChange] = useState(props.listChange);
  if (seenChange !== props.listChange) {
    seeChange(props.listChange);
    setSaved(loadFilter(key, lists, base));
  }
  const dueChoices = page === "Today" ? dueOptions.slice(0, 2) : dueOptions;
  const cleaned = cleanFilter(saved, lists, base);
  const filters = dueChoices.some((o) => o.value === cleaned.due)
    ? cleaned
    : { ...cleaned, due: "" };
  const setFilters = (next: TaskFilter) => {
    setSaved(next);
    saveFilter(key, next);
  };
  const chips = [
    ...(!list && filters.lists.length
      ? [
          {
            key: "lists",
            label:
              filters.lists.length > 2
                ? filters.lists.length + " lists"
                : filters.lists.join(", "),
          },
        ]
      : []),
    ...(filters.prio
      ? [
          {
            key: "prio",
            label:
              priorityChoices.find((o) => o.value === filters.prio)?.label +
              (filters.prio === "0" ? "" : " priority"),
          },
        ]
      : []),
    ...(filters.due
      ? [
          {
            key: "due",
            label: dueOptions.find((o) => o.value === filters.due)?.chip,
          },
        ]
      : []),
    ...(filters.sort !== base.sort
      ? [
          {
            key: "sort",
            label:
              filters.sort === "manual"
                ? "Your own order"
                : "Sorted by " +
                  sortOptions
                    .find((o) => o.value === filters.sort)
                    ?.label.toLowerCase(),
          },
        ]
      : []),
  ];
  const active = chips.length;
  const visible = (x: Item) =>
    x.kind === "task" &&
    (list
      ? x.data.list === list
      : page === "Today"
        ? x.data.done
          ? (x.data.completedOn || x.date) === today
          : onToday(x, today)
        : true) &&
    matchesFilter(x, list ? { ...filters, lists: [] } : filters, today) &&
    (!props.filter || matchesFilter(x, props.filter, today));
  const tasks = items
    .filter(
      (x) =>
        visible(x) &&
        [x.title, x.data.body, x.data.list]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sortTasks(
        a,
        b,
        filters.sort === "manual"
          ? (props.filter?.sort ?? "manual")
          : filters.sort,
      ),
    );
  const chosen = tasks.filter((x) => selection.picked.has(x.id));
  const done = tasks.filter((x) => x.data.done);
  const overdue = (x: Item) =>
    (!!x.date && x.date < today) || (!!x.data.due && x.data.due < today);
  const byTime = (a: Item, b: Item) =>
    (a.data.time || "99").localeCompare(b.data.time || "99") ||
    (b.data.priority ?? 0) - (a.data.priority ?? 0);
  const tomorrowCount = items.filter(
    (x) =>
      x.kind === "task" &&
      !x.data.done &&
      matchesFilter(x, { ...blankFilter, due: "tomorrow" }, today),
  ).length;
  const home = page === "Today" && !list;
  const open = tasks.filter((x) => !x.data.done);
  const late = home ? open.filter(overdue) : [];
  const current = home ? open.filter((x) => !overdue(x)) : open;
  if (home && filters.sort === "due" && !props.filter) current.sort(byTime);
  const groups = [
    { key: "overdue", title: "Overdue", idx: -3, tone: "late", rows: late },
    {
      key: "pinned",
      title: "Pinned",
      idx: -1,
      rows: current.filter((x) => x.data.pinned),
    },
    ...lists.map((name, idx) => ({
      key: "list-" + name,
      title: name,
      idx,
      rows: current.filter(
        (x) => !x.data.pinned && (x.data.list || "Inbox") === name,
      ),
    })),
    {
      key: "completed" + Boolean(query),
      title: home ? "Done today" : "Completed",
      idx: -2,
      startClosed: home,
      rows: done,
    },
  ];
  return (
    <>
      <Capture {...props} inline visible={visible} />
      {smart && (
        <>
          <p className="smartLine">
            <ListFilter />
            <span>Smart list · {describeFilter(smart.filter)}</span>
            <button
              className="ghost"
              onClick={() => props.setEditingSmart?.(!props.editingSmart)}
            >
              Edit filter
            </button>
          </p>
          {props.editingSmart && (
            <SmartFilterEditor
              key={smart.id}
              saved={smart.filter}
              lists={lists}
              save={(filter) => props.changeSmart?.(smart.id, filter)}
              close={() => props.setEditingSmart?.(false)}
            />
          )}
        </>
      )}
      {target && (
        <TaskActions
          key={target.item.id}
          ListIcon={ListIcon}
          options={props}
          target={target}
          close={() => openActions(undefined)}
        />
      )}
      <div className="flex sectionTitle">
        <h2 id={page === "Today" ? "today-tasks-title" : undefined}>
          {smart
            ? smart.name
            : list || page === "Today"
              ? "Tasks"
              : "All tasks"}
        </h2>
        <small>
          <Counter value={tasks.length - done.length} /> open
        </small>
        <span className="grow" />
        {page === "Today" && (
          <button className="cardLink" onClick={() => props.go?.("Tasks")}>
            Open Tasks
            <ArrowRight />
          </button>
        )}
        <FilterMenu
          label="Filter and sort tasks"
          summary={active ? String(active) : ""}
        >
          <TaskFilterControls
            filters={filters}
            lists={lists}
            dueChoices={dueChoices}
            showLists={!list}
            change={setFilters}
          />
          {!smart &&
            active > 0 &&
            props.saveSmart &&
            page !== "Today" &&
            (savingSmart ? (
              <SaveSmartForm
                valid={props.smartNameOk ?? (() => true)}
                cancel={() => setSavingSmart(false)}
                save={(name, icon) => {
                  props.saveSmart?.(name, icon, {
                    ...filters,
                    lists: list ? [list] : filters.lists,
                  });
                  setSavingSmart(false);
                }}
              />
            ) : (
              <button
                className="saveSmartOpen ghost"
                onClick={() => setSavingSmart(true)}
              >
                <ListFilterPlus />
                Save as smart list…
              </button>
            ))}
        </FilterMenu>
      </div>
      {active > 0 && (
        <div className="chips" aria-label="Active filters">
          {chips.map((c) => (
            <span className="chip" key={c.key}>
              {c.label}
              <button
                aria-label={"Remove " + c.label}
                onClick={() =>
                  setFilters({
                    ...filters,
                    ...(c.key === "lists"
                      ? { lists: [] }
                      : c.key === "sort"
                        ? { sort: base.sort }
                        : { [c.key]: "" }),
                  })
                }
              >
                <X />
              </button>
            </span>
          ))}
          <button className="clearBtn ghost" onClick={() => setFilters(base)}>
            Clear
          </button>
        </div>
      )}
      {!tasks.length && (
        <EmptyState
          {...(query || active
            ? {
                art: "search" as const,
                title: "No matching tasks",
                line: active
                  ? "Try another search or clear the filter."
                  : "Try another search.",
                action: active
                  ? { label: "Clear filter", run: () => setFilters(base) }
                  : undefined,
              }
            : smart
              ? {
                  art: "calendar" as const,
                  title:
                    smartEmptyTitle[smart.filter.due] ??
                    "Nothing in " + smart.name,
                  line: "Tasks that match this smart list will show up here.",
                }
              : list === "Inbox"
                ? {
                    art: "inbox" as const,
                    title: "Inbox is empty",
                    line: "Jot anything down above and sort it into lists later.",
                  }
                : list
                  ? {
                      art: "list" as const,
                      title: "No tasks in " + list,
                      line:
                        "Add one above, or drag a task onto " +
                        list +
                        " in the sidebar.",
                    }
                  : page === "Today"
                    ? {
                        art: "sun" as const,
                        title: "Your day is clear",
                        line: "Nothing planned yet. Add a task above, or enjoy the space.",
                      }
                    : {
                        art: "list" as const,
                        title: "No tasks yet",
                        line: "Add your first task above.",
                      })}
        />
      )}
      {home && !open.length && done.length > 0 && (
        <div className="allDone">
          <svg viewBox="0 0 64 52" aria-hidden="true">
            <path className="draw" d="M6 30l14 13L58 8" />
            <path d="M4 48h56" strokeDasharray="2 5" />
          </svg>
          <div>
            <h3>All done for today</h3>
            <span className="quiet">
              {done.length} {done.length === 1 ? "task" : "tasks"} finished.
            </span>
            {tomorrowCount > 0 && (
              <button className="ghost" onClick={props.openTomorrow}>
                Tomorrow has {tomorrowCount}{" "}
                {tomorrowCount === 1 ? "task" : "tasks"}
              </button>
            )}
          </div>
        </div>
      )}
      {groups.map(({ key, ...group }) => (
        <TaskGroup
          key={key}
          {...group}
          options={props}
          manual={() => setFilters({ ...filters, sort: "manual" })}
          openActions={(target) => {
            selection.clear();
            openActions(target);
          }}
          selection={selection}
          expandDone={!!query}
        />
      ))}
      {chosen.length > 0 && (
        <SelectionBar tasks={chosen} options={props} clear={selection.clear} />
      )}
    </>
  );
}

function SmartFilterEditor({
  saved,
  lists,
  save,
  close,
}: {
  saved: TaskFilter;
  lists: string[];
  save: (filter: TaskFilter) => void;
  close: () => void;
}) {
  const [draft, change] = useState(saved);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      const at = e.target as Element;
      if (!panel.current?.contains(at) && !at.closest?.(".smartLine button"))
        close();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  });
  return (
    <div
      className="smartEdit"
      role="group"
      aria-label="Edit smart list filter"
      ref={panel}
    >
      <TaskFilterControls filters={draft} lists={lists} change={change} />
      <div className="smartEditActions">
        <button className="secondary" onClick={close}>
          Cancel
        </button>
        <button
          className="primary"
          onClick={() => {
            save(draft);
            close();
          }}
        >
          Save filter
        </button>
      </div>
    </div>
  );
}

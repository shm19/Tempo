import { Disclosure, stored } from "./Disclosure";
import { SortedGroup } from "./SortedGroup";
import { Counter } from "./Counter";
import { useQuickDialog } from "./useQuickDialog";
import { ListIcon, listOptions, TaskTitle } from "./EmojiPicker";
import { type useTaskDrag } from "./taskDrag";
import "./Tasks.css";

import { Alert } from "./Feedback";
import { TaskActions, type Target, type Controls } from "./TaskActions";

import { Dropdown } from "./Dropdown";
import { Priority, PriorityFlag } from "./Priority";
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
  WandSparkles,
  ArrowRight,
  ListFilter,
  ListFilterPlus,
} from "lucide-react";
import {
  onToday,
  getLists,
  minutes,
  taskDraft,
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
type TaskProps = Props &
  Controls & {
    draftCache?: Map<string, { title: string; priority: number; list: string }>;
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
  const { dialog, input } = useQuickDialog();
  const menuEscape = useRef(false);
  function dismiss() {
    if (!pending) close();
  }
  return (
    <dialog
      className="quickDialog"
      ref={dialog}
      aria-label="Quick capture"
      onKeyDownCapture={(e) => {
        if (
          e.key === "Escape" &&
          dialog.current?.querySelector(
            '[role="combobox"][aria-expanded="true"]',
          )
        ) {
          menuEscape.current = true;
          setTimeout(() => (menuEscape.current = false));
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (!menuEscape.current) dismiss();
      }}
    >
      <div className="flex">
        <h2 className="grow">Quick capture</h2>
        <button
          className="iconButton"
          aria-label="Close quick capture"
          disabled={pending}
          onClick={dismiss}
        >
          <X />
        </button>
      </div>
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
          if (dialog.current?.open) close();
        }}
        edit={(draft, opened) =>
          props.edit(draft, () => {
            opened?.();
            close();
          })
        }
      />
      <small className="quickFoot">
        {pending ? (
          "Saving task…"
        ) : (
          <>
            <span>
              <kbd>Enter</kbd> save
            </span>
            <span>
              <kbd>Esc</kbd> cancel
            </span>
          </>
        )}
      </small>
    </dialog>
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
  const [picked, pick] = useState<string | null>(null);
  const defaultDay = inline
    ? (picked ?? addDateFor(filter, today) ?? (page === "Today" ? today : ""))
    : defaults.date;
  const [note, describe] = useState<string | null>(null);
  const noteBox = useRef<HTMLTextAreaElement>(null);
  const field = useRef<HTMLInputElement | null>(null);
  const draft = draftCache?.get(cacheKey);
  const [priority, setPriority] = useState(
      draft?.priority ?? defaults.data.priority ?? 0,
    ),
    [title, type] = useState(draft?.title ?? ""),
    [selected, choose] = useState(draft?.list || defaults.data.list || "Inbox"),
    [smart, toggle] = useState(localStorage.getItem("tempo-parse") !== "off"),
    [saving, save] = useState(false);
  useEffect(() => {
    if (title) draftCache?.set(cacheKey, { title, priority, list: selected });
    else draftCache?.delete(cacheKey);
  }, [draftCache, cacheKey, title, priority, selected]);
  const lists = useMemo(() => getLists(items), [items]);
  const tokens = useMemo(() => extractTokens(title, lists), [title, lists]);
  const chosenList = tokens.list ?? selected;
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
  const base = useMemo(
    () =>
      smart
        ? recognize(clean, chosenList, new Date(), defaultDay, system)
        : taskDraft(clean, defaultDay, chosenList),
    [smart, clean, chosenList, defaultDay, today, system],
  );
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
  return (
    <CaptureField
      className={inline ? "inlineAdd" : undefined}
      value={title}
      set={type}
      submit={submit}
      label={inline ? "Add task" : "Quick task"}
      placeholder={inline ? "Add task" : smart ? "Add a task…" : "Add a task"}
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
          <span className="dateChip">
            <DateTimePicker
              kind="date"
              clearable
              label={
                "Date: " +
                (parsed.date ? taskDate(parsed.date, today) : "No date")
              }
              display={
                (parsed.date ? taskDate(parsed.date, today) : "No date") +
                (d.time ? " " + d.time : "")
              }
              value={parsed.date}
              onChange={pick}
            />
          </span>
        ) : (
          <>
            <button
              type="button"
              aria-label="Recognize dates and times"
              title="Recognize dates and times"
              aria-pressed={smart}
              onClick={() => {
                toggle(!smart);
                localStorage.setItem("tempo-parse", smart ? "off" : "on");
              }}
            >
              <WandSparkles />
            </button>
            <Priority
              small
              disabled={saving}
              value={chosenPriority}
              change={(p) => {
                setPriority(p);
                type(dropToken(title, lists, "!"));
              }}
            />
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
            });
          }}
        >
          <CalendarClock />
          {taskDate(parsed.date, today)} {d.time}{" "}
          {d.minutes && "· " + minutes(d.minutes)}{" "}
          {d.due && "· Due " + displayDate(d.due)}{" "}
          {d.reminder && "· Remind " + d.reminder.replace("T", " ")} <b>Edit</b>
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
}: {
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
              {...options.taskDrag?.row(t, manual)}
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
                aria-keyshortcuts="Shift+F10 Alt+ArrowUp Alt+ArrowDown"
                onKeyDown={(e) => {
                  if (!e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key))
                    return;
                  e.preventDefault();
                  const down = e.key === "ArrowDown";
                  const target = rows[index + (down ? 1 : -1)];
                  if (target) options.taskDrag?.place(t, target, down, manual);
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
                  edit(t);
                }}
              >
                <span className={d.done ? "completed" : ""}>
                  <TaskTitle item={t} />
                </span>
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
                  {!!d.priority && <PriorityFlag level={d.priority} />}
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

  const { items, today, page, list, query = "", smart } = props,
    lists = getLists(items);
  const key = filterKey(page ?? "", list, smart?.id);
  const [savingSmart, setSavingSmart] = useState(false);
  const [draftFilter, setDraftFilter] = useState<TaskFilter>(
    props.smart?.filter ?? blankFilter,
  );
  const base = defaultFilter(page ?? "");
  const [saved, setSaved] = useState(() => loadFilter(key, lists, base));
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
              "Sorted by " +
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
  const todayGroups =
    page === "Today" && !list
      ? [
          {
            title: "Overdue",
            idx: -3,
            tone: "late",
            rows: tasks.filter((x) => !x.data.done && overdue(x)),
          },
          {
            title: "Today",
            idx: -3,
            rows: tasks
              .filter((x) => !x.data.done && !overdue(x))
              .sort((a, b) =>
                filters.sort === "due" && !props.filter ? byTime(a, b) : 0,
              ),
          },
          {
            title: "Done today",
            idx: -2,
            startClosed: true,
            rows: done,
          },
        ]
      : undefined;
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
              onClick={() => {
                setDraftFilter(smart.filter);
                props.setEditingSmart?.(!props.editingSmart);
              }}
            >
              Edit filter
            </button>
          </p>
          {props.editingSmart && (
            <div
              className="smartEdit"
              role="group"
              aria-label="Edit smart list filter"
            >
              <TaskFilterControls
                filters={draftFilter}
                lists={lists}
                change={setDraftFilter}
              />
              <div className="flex">
                <button
                  className="secondary"
                  onClick={() => props.setEditingSmart?.(false)}
                >
                  Cancel
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    props.changeSmart?.(smart.id, draftFilter);
                    props.setEditingSmart?.(false);
                  }}
                >
                  Save filter
                </button>
              </div>
            </div>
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
      {todayGroups &&
        !todayGroups[0].rows.length &&
        !todayGroups[1].rows.length &&
        done.length > 0 && (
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
      {todayGroups?.map((g) => (
        <TaskGroup
          key={g.title}
          title={g.title}
          idx={g.idx}
          tone={g.tone}
          startClosed={g.startClosed}
          options={props}
          manual={() => setFilters({ ...filters, sort: "manual" })}
          openActions={openActions}
          expandDone={!!query}
          rows={g.rows}
        />
      ))}
      {!todayGroups &&
        ["Pinned", ...lists, "Completed"].map((l, j) => {
          const idx = j === 0 ? -1 : j === lists.length + 1 ? -2 : j - 1;
          return (
            <TaskGroup
              key={idx === -2 ? "completed" + Boolean(query) : idx}
              title={l}
              idx={idx}
              options={props}
              manual={() => setFilters({ ...filters, sort: "manual" })}
              openActions={openActions}
              expandDone={!!query}
              rows={
                idx === -2
                  ? done
                  : tasks.filter(
                      (t) =>
                        !t.data.done &&
                        (idx === -1
                          ? t.data.pinned
                          : !t.data.pinned && t.data.list === l),
                    )
              }
            />
          );
        })}
    </>
  );
}

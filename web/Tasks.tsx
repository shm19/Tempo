import { Disclosure, stored } from "./Disclosure";
import { SortedGroup } from "./SortedGroup";
import { Counter } from "./Counter";
import { useQuickDialog } from "./useQuickDialog";
import { ListIcon, listOptions, TaskTitle } from "./EmojiPicker";
import { manualOrder, type useTaskDrag } from "./taskDrag";

import { Alert } from "./Feedback";
import { TaskActions, type Target, type Controls } from "./TaskActions";

import { Dropdown } from "./Dropdown";
import { priorityOptions, Priority, PriorityFlag } from "./Priority";
import {
  useMemo,
  useRef,
  useEffect,
  useId,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";
import {
  Plus,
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
  Check,
  ListTodo,
} from "lucide-react";
import {
  onToday,
  getLists,
  minutes,
  taskDraft,
  newTask,
  type Props,
  type Item,
} from "./model";
import { useCalendar } from "./CalendarContext";
import { recognize } from "./parse";
import { DateTimePicker } from "./DateTimePicker";
const composing = (e: KeyboardEvent<HTMLElement>) =>
  e.nativeEvent.isComposing || e.keyCode === 229;
type TaskProps = Props &
  Controls & {
    draftCache?: Map<string, { title: string; priority: number; list: string }>;
    taskDrag?: ReturnType<typeof useTaskDrag>;
    quickInput?: Ref<HTMLInputElement>;
    announce?: (item: Item, detail?: string) => void;
    page: string;
    list?: string;
    query?: string;
  };
export function QuickDialog({
  close,
  ...props
}: TaskProps & { close: () => void }) {
  const [pending, wait] = useState(false);
  const { dialog, input } = useQuickDialog();
  function dismiss() {
    if (!pending) close();
  }
  return (
    <dialog
      className="quickDialog"
      ref={dialog}
      aria-label="Quick capture"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <div className="flex">
        <h2 className="grow">Quick capture</h2>
        <button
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
      <small>
        {pending ? "Saving task…" : "Enter to save · Esc to cancel"}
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
}: TaskProps & { onSaved?: () => void; inline?: boolean }) {
  const { displayDate, taskDate, system } = useCalendar();
  const [error, fail] = useState("");
  const cacheKey = list ?? "";
  const defaults = newTask(items, today, inline ? (list ?? "Inbox") : list);
  const [picked, pick] = useState<string | null>(null);
  const defaultDay = inline
    ? (picked ?? (page === "Today" ? today : ""))
    : defaults.date;
  const hint = useId();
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
  const base = useMemo(
    () =>
      smart
        ? recognize(title, selected, new Date(), defaultDay, system)
        : taskDraft(title.trim(), defaultDay, selected),
    [smart, title, selected, defaultDay, today, system],
  );
  const withPriority = priority
    ? { ...base, data: { ...base.data, priority } }
    : base;
  const parsed = note?.trim()
    ? { ...withPriority, data: { ...withPriority.data, body: note.trim() } }
    : withPriority;
  const d = parsed.data;
  const changed =
    !inline &&
    title.trim() &&
    (parsed.date !== today ||
      parsed.title !== title.trim() ||
      d.time ||
      d.due ||
      d.minutes ||
      d.reminder);
  return (
    <div className={inline ? "capture inlineAdd" : "capture"}>
      <form
        className="flex"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!title.trim() || saving) return;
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
                page === "Today" && !onToday(saved, today)
                  ? saved.date
                    ? "Scheduled for " + displayDate(saved.date)
                    : "Added to " + selected + " without a date"
                  : undefined,
              );
            else if (!parsed.date)
              help("Added to " + selected + " without a date");
            else if (parsed.date > today)
              help("Scheduled for " + displayDate(parsed.date));
          } catch (e) {
            fail(String(e));
          } finally {
            save(false);
          }
        }}
      >
        <Plus />
        <input
          className="grow"
          value={title}
          onChange={(e) => type(e.target.value)}
          ref={(node) => {
            field.current = node;
            if (typeof quickInput === "function") quickInput(node);
            else if (quickInput)
              (quickInput as { current: HTMLInputElement | null }).current =
                node;
          }}
          aria-label={inline ? "Add task" : "Quick task"}
          aria-describedby={inline ? hint : undefined}
          placeholder={
            inline ? "Add task" : smart ? "Add a task…" : "Add a task"
          }
          readOnly={saving}
          onKeyDown={(e) => {
            if (!inline) return;
            if (e.key === "Escape") {
              type("");
              describe(null);
            } else if (e.key === "Enter" && composing(e)) {
              return;
            } else if (e.key === "Enter" && e.shiftKey) {
              e.preventDefault();
              describe(note ?? "");
              requestAnimationFrame(() => noteBox.current?.focus());
            } else if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        {inline ? (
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
              value={priority}
              change={setPriority}
            />
            <Dropdown
              compact
              label="Task list"
              value={selected}
              disabled={saving}
              onChange={choose}
              options={listOptions(getLists(items))}
            />
            <button aria-label="Add task" disabled={saving || !title.trim()}>
              <CornerDownLeft />
            </button>
          </>
        )}
      </form>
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
      {inline && (
        <small id={hint} className="addHint">
          Shift+Enter add description
        </small>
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
    </div>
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
}: {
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
  const [closed, collapse] = useState(
    idx === -2 && !expandDone && stored.get(memory) === "closed",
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
        className="groupLabel"
        open={!closed}
        onClick={() => {
          if (idx === -2) stored.set(memory, closed ? "open" : "closed");
          collapse(!closed);
        }}
      >
        {idx === -1 ? (
          <Pin />
        ) : idx === -2 ? (
          <Check />
        ) : (
          <ListIcon index={idx} />
        )}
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
                  {!!d.priority && <PriorityFlag level={d.priority} />}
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
const initialFilters = {
  group: "",
  priority: "",
  status: "",
  when: "",
  order: "Manual",
  reverse: false,
};
const choices = (names: string[]) =>
  names.map((label) => ({ label, value: label }));
export function Tasks(props: TaskProps) {
  const [target, openActions] = useState<Target>();

  const { items, today, page, list, query = "", edit } = props,
    lists = getLists(items);
  const [filters, setFilters] = useState(initialFilters);
  const [shown, show] = useState(false);
  const { group, priority, status, when, order, reverse } = filters;
  const active = [
    group,
    priority,
    status,
    when,
    order !== "Manual",
    reverse,
  ].filter(Boolean).length;
  const tasks = items
    .filter(
      (x) =>
        x.kind === "task" &&
        (list
          ? x.data.list === list
          : page === "Today"
            ? onToday(x, today)
            : true) &&
        (!group || x.data.list === group) &&
        (!priority || String(x.data.priority ?? 0) === priority) &&
        (!status || !!x.data.done === (status === "Done")) &&
        (!when ||
          (when === "No date"
            ? !x.date
            : when === "Overdue"
              ? !x.data.done &&
                ((!!x.date && x.date < today) ||
                  (!!x.data.due && x.data.due < today))
              : when === "Today"
                ? x.date === today
                : when === "Upcoming"
                  ? x.date > today
                  : when === "Has reminder"
                    ? !!x.data.reminder
                    : !!x.data.due)) &&
        [x.title, x.data.body, x.data.list]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => {
      const sign = reverse ? -1 : 1;
      if (order === "Manual") return sign * manualOrder(a, b);
      const byDate =
        (a.date || "z").localeCompare(b.date || "z") ||
        (a.data.time || "z").localeCompare(b.data.time || "z");
      const cmp =
        order === "Priority"
          ? (b.data.priority ?? 0) - (a.data.priority ?? 0)
          : order === "Title"
            ? a.title.localeCompare(b.title)
            : order === "Estimate"
              ? (a.data.minutes ?? 0) - (b.data.minutes ?? 0)
              : order === "Deadline"
                ? (a.data.due || "z").localeCompare(b.data.due || "z")
                : byDate;
      return sign * (cmp || byDate || a.id - b.id);
    });
  const done = tasks.filter((x) => x.data.done);
  return (
    <>
      <Capture {...props} inline />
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
        <h2>
          {list ? "Tasks" : page === "Today" ? "Today’s tasks" : "All tasks"}
        </h2>
        <small>
          <Counter value={tasks.length - done.length} /> open
        </small>
        <span className="grow" />
        <button
          aria-expanded={shown}
          aria-label="Filter and sort"
          onClick={() => show(!shown)}
        >
          Filter{active ? " · " + active : ""}
        </button>
      </div>
      {shown && (
        <div className="taskFilters">
          {!list && (
            <Dropdown
              label="Filter list"
              value={group}
              onChange={(group) => setFilters({ ...filters, group })}
              options={[
                { label: "All lists", value: "" },
                ...listOptions(lists),
              ]}
            />
          )}
          <Dropdown
            label="Filter priority"
            value={priority}
            onChange={(priority) => setFilters({ ...filters, priority })}
            options={[
              { label: "All priorities", value: "" },
              ...priorityOptions,
            ]}
          />
          <Dropdown
            label="Filter status"
            value={status}
            onChange={(status) => setFilters({ ...filters, status })}
            options={[
              { label: "Any status", value: "" },
              ...choices(["Open", "Done"]),
            ]}
          />
          <Dropdown
            label="Filter date"
            value={when}
            onChange={(when) => setFilters({ ...filters, when })}
            options={[
              { label: "Any date", value: "" },
              ...choices([
                "Overdue",
                "Today",
                ...(page === "Today" ? [] : ["Upcoming", "No date"]),
                "Has deadline",
                "Has reminder",
              ]),
            ]}
          />
          <Dropdown
            label="Sort by"
            value={order}
            onChange={(order) => setFilters({ ...filters, order })}
            options={choices([
              "Manual",
              "Priority",
              "Scheduled",
              "Deadline",
              "Estimate",
              "Title",
            ]).map((o) => ({ ...o, label: "Sort · " + o.label }))}
          />
          <button
            aria-pressed={reverse}
            onClick={() => setFilters({ ...filters, reverse: !reverse })}
          >
            Reverse
          </button>
          <button onClick={() => setFilters(initialFilters)}>Reset</button>
        </div>
      )}
      {!tasks.length && (
        <div className="empty">
          <ListTodo />
          <h3>
            {query || active
              ? "No matching tasks"
              : page === "Today"
                ? "Your day is open"
                : "No tasks yet"}
          </h3>
          <p>
            {query || active
              ? "Try another search or reset filters."
              : "Add a task above or schedule a block of time."}
          </p>
          {!query && !active && (
            <button
              className="secondary"
              onClick={() => edit(newTask(items, today, list))}
            >
              <Plus />
              New task
            </button>
          )}
        </div>
      )}
      {["Pinned", ...lists, "Completed"].map((l, j) => {
        const idx = j === 0 ? -1 : j === lists.length + 1 ? -2 : j - 1;
        return (
          <TaskGroup
            key={idx === -2 ? "completed" + status + Boolean(query) : idx}
            title={l}
            idx={idx}
            options={props}
            manual={() =>
              setFilters((f) => ({ ...f, order: "Manual", reverse: false }))
            }
            openActions={openActions}
            expandDone={status === "Done" || !!query}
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

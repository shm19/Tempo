import { Dropdown } from "./Dropdown";
import { Priority, PriorityFlag } from "./Priority";
import { useMemo, useRef, useEffect, useState, type Ref } from "react";
import {
  Plus,
  X,
  CornerDownLeft,
  CalendarClock,
  Pin,
  Bell,
  Paperclip,
  ChevronDown,
  ChevronRight,
  ListChecks,
  Clock3,
  WandSparkles,
  Check,
  Inbox,
  BriefcaseBusiness,
  Laptop,
  Guitar,
  Heart,
  Hash,
  ListTodo,
} from "lucide-react";
import {
  displayDate,
  onToday,
  taskDate,
  getLists,
  minutes,
  taskDraft,
  type Props,
  type Item,
} from "./model";
import { recognize } from "./parse";
export const listIcons = [Inbox, Guitar, Heart, Laptop, BriefcaseBusiness];
export function ListIcon({ index }: { index: number }) {
  const Icon = listIcons[index] || Hash;
  return <Icon className={"listColor c" + (index % 5)} />;
}
type TaskProps = Props & {
  quickInput?: Ref<HTMLInputElement>;
  page: string;
  list?: string;
  query: string;
  help: (x: string) => void;
};
export function QuickDialog({
  close,
  ...props
}: TaskProps & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    input.current?.focus();
    return () => element.close();
  }, []);
  return (
    <dialog
      className="quickDialog"
      ref={dialog}
      aria-label="Quick capture"
      onCancel={close}
    >
      <div className="flex">
        <h2 className="grow">Quick capture</h2>
        <button aria-label="Close quick capture" onClick={close}>
          <X />
        </button>
      </div>
      <Capture
        {...props}
        quickInput={input}
        onSaved={() => {
          if (dialog.current?.open) close();
        }}
        edit={(draft) => {
          close();
          props.edit(draft);
        }}
      />
      <small>Enter to save · Esc to cancel</small>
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
}: TaskProps & { onSaved?: () => void }) {
  const [error, fail] = useState("");
  const [priority, setPriority] = useState(0),
    [title, type] = useState(""),
    [selected, choose] = useState(list || "Inbox"),
    [smart, toggle] = useState(localStorage.getItem("tempo-parse") !== "off"),
    [saving, save] = useState(false);
  const base = useMemo(
    () =>
      smart
        ? recognize(title, selected)
        : taskDraft(title.trim(), today, selected),
    [smart, title, selected, today],
  );
  const parsed = priority
    ? { ...base, data: { ...base.data, priority } }
    : base;
  const d = parsed.data;
  const changed =
    title.trim() &&
    (parsed.date !== today ||
      parsed.title !== title.trim() ||
      d.time ||
      d.due ||
      d.minutes ||
      d.reminder);
  return (
    <div className="capture">
      <form
        className="flex"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!title.trim() || saving) return;
          fail("");
          save(true);
          try {
            await put(parsed);
            setPriority(0);
            type("");
            onSaved?.();
            if (parsed.date > today)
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
          ref={quickInput}
          aria-label="Quick task"
          placeholder={smart ? "Add a task…" : "Add a task"}
          readOnly={saving}
        />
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
          options={getLists(items).map((l, index) => ({
            value: l,
            label: l,
            icon: <ListIcon index={index} />,
          }))}
        />
        <button aria-label="Add task" disabled={saving || !title.trim()}>
          <CornerDownLeft />
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {changed && (
        <button
          className="parsed flex wrap"
          disabled={saving}
          onClick={() => {
            edit(parsed);
            setPriority(0);
            type("");
          }}
        >
          <CalendarClock />
          {displayDate(parsed.date)} {d.time}{" "}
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
  rows,
  idx,
  options,
}: {
  title: string;
  rows: Item[];
  idx: number;
  options: TaskProps;
}) {
  const { today, edit, put, help } = options;
  const [closed, collapse] = useState(idx === -2);
  if (!rows.length) return null;
  return (
    <section className="taskGroup">
      <button
        className="groupLabel"
        aria-expanded={!closed}
        onClick={() => collapse(!closed)}
      >
        {closed ? <ChevronRight /> : <ChevronDown />}
        {idx === -1 ? (
          <Pin />
        ) : idx === -2 ? (
          <Check />
        ) : (
          <ListIcon index={idx} />
        )}
        {title}
        <small>{rows.length}</small>
      </button>
      {!closed &&
        rows.map((t) => {
          const d = t.data;
          return (
            <div key={t.id} className="taskRow" data-level={d.priority || 0}>
              <input
                type="checkbox"
                aria-label={"Complete " + t.title}
                checked={!!d.done}
                onChange={() =>
                  put({ ...t, data: { ...d, done: !d.done } }).catch((e) =>
                    help(String(e)),
                  )
                }
              />
              <button onClick={() => edit(t)}>
                <span className={d.done ? "completed" : ""}>{t.title}</span>
                <span className="meta">
                  {!!d.priority && <PriorityFlag level={d.priority} />}
                  {!!d.steps?.length && (
                    <>
                      <ListChecks />
                      {d.steps.filter((x) => x.done).length}/{d.steps.length}
                    </>
                  )}
                  {!!d.media?.length && <Paperclip />}
                  {d.reminder && <Bell />}
                  {d.due && (
                    <span className={d.due < today ? "red" : ""}>
                      Due {taskDate(d.due, today)}
                    </span>
                  )}
                  {t.date !== today && t.date !== d.due && (
                    <span className={t.date < today ? "red" : ""}>
                      {t.date < today && !d.done ? "Scheduled " : ""}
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
            </div>
          );
        })}
    </section>
  );
}
export function Tasks(props: TaskProps) {
  const { items, today, page, list, query, edit } = props,
    lists = getLists(items);
  const tasks = items
    .filter(
      (x) =>
        x.kind === "task" &&
        (list
          ? x.data.list === list
          : page === "Today"
            ? onToday(x, today)
            : true) &&
        [x.title, x.data.body, x.data.list]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        (b.data.priority || 0) - (a.data.priority || 0) ||
        a.date.localeCompare(b.date) ||
        (a.data.time || "z").localeCompare(b.data.time || "z"),
    );
  const done = tasks.filter((x) => x.data.done);
  return (
    <>
      <Capture {...props} />
      <div className="flex sectionTitle">
        <h2>
          {list ? "Tasks" : page === "Today" ? "Today’s tasks" : "All tasks"}
        </h2>
        <small>{tasks.length - done.length} open</small>
        <span className="grow" />
        <button
          aria-label="Detailed task"
          onClick={() => edit(taskDraft("", today, list || "Inbox"))}
        >
          <CalendarClock />
          Schedule
        </button>
      </div>
      {!tasks.length && (
        <div className="empty">
          <ListTodo />
          <h3>
            {query
              ? "No matching tasks"
              : page === "Today"
                ? "Your day is open"
                : "No tasks yet"}
          </h3>
          <p>
            {query
              ? "Try another search."
              : "Add a task above or schedule a block of time."}
          </p>
          {!query && (
            <button
              className="secondary"
              onClick={() => edit(taskDraft("", today, list || "Inbox"))}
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
            key={idx}
            title={l}
            idx={idx}
            options={props}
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

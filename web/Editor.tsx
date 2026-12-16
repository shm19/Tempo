import { EmojiPicker, listOptions } from "./EmojiPicker";
import { useAutosave, type SaveGuard } from "./Autosave";
import { useConfirm } from "./Feedback";
import { Alert } from "./Feedback";
import { DateTimePicker } from "./DateTimePicker";
import { HabitFields } from "./HabitFields";
import { TaskSchedule } from "./TaskSchedule";
import "./TaskPane.css";
import { Ellipsis, ListChecks } from "lucide-react";
import { Dropdown } from "./Dropdown";
import { Priority } from "./Priority";
import { useRef, useState, useMemo, useEffect } from "react";
import { Plus, Trash2, X, Pin, Play } from "lucide-react";
import {
  dayKey,
  reschedule,
  normalizeGoal,
  faces,
  moods,
  type Data,
  type Draft,
  type Item,
} from "./model";
import { upload } from "./api";
import { Media, type AttachmentValue } from "./Media";
type Options = {
  guard?: SaveGuard;
  changed?: boolean;
  value: Draft | Item;
  lists: string[];
  close: () => void;
  put: (x: Draft | Item) => Promise<Item>;
  remove: (x: Item) => Promise<void>;
  start: (id: number) => void;
};
export function Mood({
  value,
  onChange,
}: {
  value?: number;
  onChange: (m: number) => void;
}) {
  return (
    <div className="moods">
      {faces.map((f, i) => (
        <button
          type="button"
          key={f}
          aria-label={moods[i]}
          title={moods[i]}
          aria-pressed={i + 1 === value}
          onClick={() => onChange(i + 1)}
        >
          {f}
        </button>
      ))}
    </div>
  );
}
export function Editor({
  value,
  lists,
  close,
  put,
  remove,
  start,
  guard,
  changed,
}: Options) {
  const [x, set] = useState(value),
    [media, attach] = useState<AttachmentValue[]>(value.data.media || []),
    [recording, record] = useState(false),
    [saving, save] = useState(false),
    [error, fail] = useState(""),
    [step, stepText] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  const [showSteps, show] = useState(!!value.data.steps?.length);
  const [more, actions] = useState(false);
  const actionBox = useRef<HTMLDivElement>(null);
  const stepInput = useRef<HTMLInputElement>(null);
  const d = x.data,
    task = x.kind === "task",
    log = ["focus", "activity"].includes(x.kind),
    journal = x.kind === "journal",
    note = x.kind === "note",
    steps = d.steps || [];
  const noun = journal
    ? "journal entry"
    : x.kind === "focus"
      ? "focus record"
      : x.kind;
  const update = (v: Data) => set(reschedule({ ...x, data: { ...d, ...v } }));
  const busy = saving || recording;
  useEffect(() => {
    if (!ref.current) {
      paneRef.current?.focus({ preventScroll: true });
      return;
    }
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const ask = useConfirm();
  const formRef = useRef<HTMLFormElement>(null);
  const uploads = useRef(new WeakMap<Blob, number>());
  const revision = useMemo(() => ({ x, media, step }), [x, media, step]);
  const auto = useAutosave({
    revision,
    guard,
    blocked: busy,
    initial: "id" in value ? value : undefined,
    dirty:
      changed ??
      (!("id" in value) && !!(journal ? d.mood : !log && x.title.trim())),
    validate: () => {
      if (!journal && !note && !x.title.trim()) return "Enter a title to save.";
      if (formRef.current?.querySelector("input:invalid"))
        return "Check the highlighted fields before leaving.";
      return "";
    },
    write: async (previous) => {
      const data = { ...d };
      if (task && !previous && data.done) data.completedOn = dayKey(new Date());
      if (task && step.trim())
        data.steps = [...steps, { title: step.trim(), done: false }];
      if (task || journal || note) {
        const ids: number[] = [];
        for (const file of media) {
          if (typeof file === "number") {
            ids.push(file);
            continue;
          }
          let id = uploads.current.get(file);
          if (id === undefined) {
            id = await upload(file);
            uploads.current.set(file, id);
          }
          ids.push(id);
        }
        data.media = ids;
      }
      return put({
        ...x,
        ...(previous ? { id: previous.id, version: previous.version } : {}),
        title: x.title.trim() || (journal ? "Journal" : "Untitled note"),
        data: x.kind === "habit" ? normalizeGoal(data) : data,
      });
    },
  });
  const dismiss = () => void auto.flush(close);
  function deleteItem() {
    if (!auto.saved || busy) return;
    actions(false);
    actionBox.current?.querySelector("button")?.focus();
    ask({
      title: "Delete this " + noun + "?",
      description:
        "“" +
        (journal ? x.date : x.title.trim() || auto.saved.title) +
        "” will be permanently deleted.",
      action: "Delete",
      accept: () =>
        void auto.flush(async (current) => {
          if (!current) return;
          save(true);
          try {
            await remove(current);
            close();
          } catch (e) {
            fail(String(e));
            save(false);
          }
        }),
    });
  }
  useEffect(() => {
    if (!task && !note && !journal && !more) return;

    function escape(e: KeyboardEvent) {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        document.querySelector(".quickDialog[open],.confirmation[open]")
      )
        return;
      if (more) {
        e.preventDefault();
        actions(false);
        actionBox.current?.querySelector("button")?.focus();
      } else if (
        !document.querySelector(
          ".taskPane [aria-expanded=true]:not(.checklistToggle)",
        )
      )
        dismiss();
    }
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !actionBox.current?.contains(e.target))
        actions(false);
    }
    window.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
    };
  });
  function addStep() {
    if (step.trim()) {
      update({ steps: [...steps, { title: step.trim(), done: false }] });
      stepText("");
    }
  }
  const form = (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        void auto.flush(close, true);
      }}
    >
      <header className="flex">
        {task ? (
          <>
            <input
              type="checkbox"
              aria-label="Task completed"
              checked={!!d.done}
              disabled={busy}
              onChange={() => update({ done: !d.done })}
            />
            <TaskSchedule live value={x} onChange={set} disabled={busy} />
            <span className="grow" />
            <Priority
              small
              disabled={busy}
              value={d.priority}
              change={(priority) => update({ priority })}
            />
          </>
        ) : (
          <>
            <small id="editorTitle">
              {auto.saved ? "Edit" : "New"} {journal ? "journal entry" : x.kind}
            </small>
            <span className="grow" />
          </>
        )}
        {(task || auto.saved) && (
          <div
            ref={actionBox}
            className="taskMore"
            onBlur={(e) => {
              if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
                actions(false);
            }}
          >
            <button
              type="button"
              aria-label={"More " + noun + " actions"}
              aria-expanded={more}
              disabled={busy}
              onClick={() => actions(!more)}
            >
              <Ellipsis />
            </button>
            {more && (
              <div className="taskMorePanel">
                {task && (
                  <button
                    type="button"
                    onClick={() => {
                      update({ pinned: !d.pinned });
                      actions(false);
                    }}
                  >
                    <Pin />
                    {d.pinned ? "Unpin task" : "Pin task"}
                  </button>
                )}
                {auto.saved && (
                  <button type="button" className="red" onClick={deleteItem}>
                    <Trash2 />
                    Delete {noun}
                  </button>
                )}
              </div>
            )}
          </div>
        )}{" "}
        <button
          type="button"
          aria-label="Close editor"
          disabled={busy}
          onClick={dismiss}
        >
          <X />
        </button>
      </header>
      <fieldset disabled={saving} className="fields">
        {task && (
          <div className="taskHeading">
            <EmojiPicker
              label="Task icon"
              value={d.icon}
              onChange={(icon) => update({ icon: icon || undefined })}
              disabled={busy}
            />
            <textarea
              className="taskTitle"
              rows={1}
              aria-label="Title"
              required
              placeholder="Task title"
              value={x.title}
              onChange={(e) => set({ ...x, title: e.target.value })}
            />
            <button
              className="checklistToggle"
              type="button"
              title="Checklist"
              aria-label="Checklist"
              aria-expanded={showSteps}
              onClick={() => {
                show(!showSteps);
                if (!showSteps)
                  requestAnimationFrame(() => stepInput.current?.focus());
              }}
            >
              <ListChecks />
            </button>
          </div>
        )}
        {!task && x.kind !== "habit" && (
          <input
            className="titleInput"
            aria-label="Title"
            required={!note && !journal}
            placeholder={
              journal ? "Journal title" : note ? "Untitled note" : "Title"
            }
            value={x.title}
            onChange={(e) => set({ ...x, title: e.target.value })}
          />
        )}
        {x.kind === "habit" && <HabitFields value={x} onChange={set} />}
        {!task && x.kind !== "habit" && (
          <div className="formGrid">
            <div className="dtField">
              Date
              <DateTimePicker
                kind="date"
                label="Date"
                max={journal ? dayKey(new Date()) : undefined}
                value={x.date}
                onChange={(date) => set({ ...x, date })}
              />
            </div>
            {journal && (
              <div className="dtField">
                Mood
                <Dropdown
                  label="Mood"
                  value={String(d.mood ?? "")}
                  options={[
                    { label: "No mood", value: "" },
                    ...moods.map((label, i) => ({
                      label,
                      value: String(i + 1),
                      icon: <span aria-hidden="true">{faces[i]}</span>,
                    })),
                  ]}
                  onChange={(value) =>
                    update({ mood: Number(value) || undefined })
                  }
                />
              </div>
            )}
            {log && (
              <>
                <label>
                  List
                  <Dropdown
                    label="List"
                    value={d.list || "Inbox"}
                    onChange={(list) => update({ list })}
                    options={listOptions(lists)}
                  />
                </label>
                <div className="dtField">
                  Start time
                  <DateTimePicker
                    kind="time"
                    label="Start time"
                    value={d.time || ""}
                    onChange={(time) => update({ time })}
                  />
                </div>
                <label>
                  Duration (min)
                  <input
                    type="number"
                    required={log}
                    min="1"
                    max="1440"
                    placeholder="Optional"
                    value={d.minutes ?? ""}
                    onChange={(e) =>
                      update({
                        minutes: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      })
                    }
                  />
                </label>
              </>
            )}
          </div>
        )}
        {task && showSteps && (
          <>
            <div className="flex">
              <h3>Checklist</h3>
              <small>
                {steps.filter((s) => s.done).length} / {steps.length}
              </small>
            </div>
            {steps.map((s, i) => (
              <div className="flex" key={i}>
                <input
                  type="checkbox"
                  aria-label={"Complete " + s.title}
                  checked={s.done}
                  onChange={() =>
                    update({
                      steps: steps.map((a, j) =>
                        i === j ? { ...a, done: !a.done } : a,
                      ),
                    })
                  }
                />
                <input
                  aria-label={"Step " + (i + 1)}
                  className="grow"
                  value={s.title}
                  onChange={(e) =>
                    update({
                      steps: steps.map((a, j) =>
                        i === j ? { ...a, title: e.target.value } : a,
                      ),
                    })
                  }
                />
                <button
                  type="button"
                  aria-label={"Remove step " + (i + 1)}
                  onClick={() =>
                    update({ steps: steps.filter((_, j) => i !== j) })
                  }
                >
                  <X />
                </button>
              </div>
            ))}
            <div className="flex">
              <input
                ref={stepInput}
                aria-label="Add checklist item"
                className="grow"
                placeholder="Add checklist item"
                value={step}
                onChange={(e) => stepText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addStep();
                  }
                }}
              />
              <button type="button" aria-label="Add step" onClick={addStep}>
                <Plus />
              </button>
            </div>
          </>
        )}
        {(task || journal || note) && (
          <>
            <textarea
              aria-label={journal ? "Journal text" : "Notes"}
              rows={task ? 6 : 9}
              placeholder={
                journal
                  ? "What shaped your day?"
                  : note
                    ? "Write a note…"
                    : "Add notes…"
              }
              value={d.body || ""}
              onChange={(e) => update({ body: e.target.value })}
            />
            <Media values={media} change={attach} busy={record} />
          </>
        )}
        {error && <Alert error>{error}</Alert>}
      </fieldset>
      <footer className="flex">
        {task && (
          <Dropdown
            compact
            label="List"
            value={d.list || "Inbox"}
            onChange={(list) => update({ list })}
            disabled={busy}
            options={listOptions(lists)}
          />
        )}
        <span className="grow" />
        {task && (
          <button
            disabled={busy || !x.title.trim()}
            type="button"
            className="secondary"
            onClick={(e) => {
              if (e.currentTarget.form?.reportValidity())
                void auto.flush((current) => {
                  if (current) {
                    close();
                    start(current.id);
                  }
                });
            }}
          >
            <Play />
            Focus
          </button>
        )}
        {recording ? <small>Recording…</small> : auto.indicator(close)}
        {!task && !note && !journal && (
          <button type="submit" className="primary" disabled={busy}>
            Done
          </button>
        )}
      </footer>
    </form>
  );
  return task || note || journal ? (
    <aside
      ref={paneRef}
      tabIndex={-1}
      className={task ? "editor taskPane" : "editor writingPane"}
      aria-label={
        task ? "Task details" : journal ? "Journal entry" : "Note details"
      }
    >
      {form}
    </aside>
  ) : (
    <dialog
      aria-labelledby="editorTitle"
      className="editor"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      {form}
    </dialog>
  );
}

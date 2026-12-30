import { todayKey } from "./clock";
import { useDialog } from "./useDialog";
import { EmojiPicker, listOptions } from "./EmojiPicker";
import { useAutosave, type SaveGuard } from "./Autosave";
import { useConfirm } from "./Feedback";
import { Alert } from "./Feedback";
import { DateTimePicker } from "./DateTimePicker";
import { HabitFields } from "./HabitFields";
import { JournalTags } from "./JournalTags";
import { TaskSchedule } from "./TaskSchedule";
import "./TaskPane.css";
import { Ellipsis, ListChecks } from "lucide-react";
import { Dropdown } from "./Dropdown";
import { Priority } from "./Priority";
import { useLayoutEffect, useRef, useState, useMemo, useEffect } from "react";
import { Trash2, X, Pin, Play } from "lucide-react";
import {
  reschedule,
  normalizeGoal,
  faces,
  moods,
  type Data,
  type Draft,
  type Item,
} from "./model";
import { useUploads } from "./uploads";
import { Media, type AttachmentValue } from "./Media";
type Options = {
  guard?: SaveGuard;
  changed?: boolean;
  value: Draft | Item;
  lists: string[];
  knownTags?: string[];
  close: () => void;
  put: (x: Draft | Item) => Promise<Item>;
  remove: (x: Item) => Promise<void>;
  start: (id: number) => void;
};
export function Editor({
  value,
  lists,
  knownTags,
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
    [error, fail] = useState("");
  const ref = useDialog();
  const paneRef = useRef<HTMLElement>(null);
  const [showSteps, show] = useState(!!value.data.steps?.length);
  const [more, actions] = useState(false);
  const actionBox = useRef<HTMLDivElement>(null);
  const [stepFocus, focusStep] = useState<number | null>(null);
  const d = x.data,
    task = x.kind === "task",
    log = x.kind === "focus",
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
    const fresh = value.kind === "task" && !("id" in value);
    (
      (fresh && formRef.current?.querySelector<HTMLElement>(".taskTitle")) ||
      paneRef.current
    )?.focus({ preventScroll: true });
  }, []);
  const ask = useConfirm();
  const formRef = useRef<HTMLFormElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const withUploads = useUploads();
  const revision = useMemo(() => ({ x, media }), [x, media]);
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
    copyLabel: task
      ? "Save separate task"
      : journal || note
        ? "Keep in Earlier notes"
        : undefined,
    write: async (previous, copy) => {
      if (copy) save(true);
      try {
        const data = { ...d };
        if (task && !previous && data.done) data.completedOn = todayKey();
        if (task && data.steps)
          data.steps = steps.filter((s) => s.title.trim());
        const send = () => {
          if (copy) {
            const title = (x.title.trim() || "Journal") + " (copy)";
            if (task) return put({ kind: "task", title, date: x.date, data });
            const mood = journal && d.mood ? "Mood " + d.mood + "/5\n" : "";
            return put({
              kind: "note",
              title,
              date: x.date,
              data: { body: mood + (d.body || ""), media: data.media },
            });
          }
          return put({
            ...x,
            ...(previous ? { id: previous.id, version: previous.version } : {}),
            title: x.title.trim() || (journal ? "Journal" : "Untitled note"),
            data: x.kind === "habit" ? normalizeGoal(data) : data,
          });
        };
        if (!(task || journal || note)) return await send();
        return await withUploads(media, (ids) => {
          data.media = ids;
          return send();
        });
      } finally {
        if (copy) save(false);
      }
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
        "” will be deleted. You can undo this for 10 seconds.",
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
        document.querySelector(
          ".quickDialog[open],.confirmation[open],.photoViewer[open]",
        )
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
  useLayoutEffect(() => {
    if (stepFocus === null) return;
    const field =
      stepFocus < 0
        ? descriptionRef.current
        : formRef.current?.querySelectorAll<HTMLInputElement>(".stepText")[
            stepFocus
          ];
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
    focusStep(null);
  }, [stepFocus]);
  const writing = journal || note;
  const titleField = (
    <input
      className="titleInput"
      disabled={saving}
      aria-label="Title"
      required={!note && !journal}
      placeholder={journal ? "Journal title" : note ? "Untitled note" : "Title"}
      value={x.title}
      onChange={(e) => set({ ...x, title: e.target.value })}
    />
  );
  const attachments = <Media values={media} change={attach} busy={record} />;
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
        ) : writing ? (
          titleField
        ) : (
          <>
            <small id="editorTitle">
              {auto.saved ? "Edit" : "New"} {x.kind}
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
          className="iconButton"
          aria-label="Close editor"
          disabled={busy}
          onClick={dismiss}
        >
          <X />
        </button>
      </header>
      <fieldset
        disabled={saving}
        className="fields"
        onMouseDown={(e) => {
          const blank = e.target as HTMLElement;
          const box = descriptionRef.current;
          if (!task || !box || e.button !== 0) return;
          if (blank !== e.currentTarget && !blank.matches(".media")) return;
          e.preventDefault();
          box.focus();
          box.setSelectionRange(box.value.length, box.value.length);
        }}
      >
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
                if (!showSteps) focusStep(steps.length);
              }}
            >
              <ListChecks />
            </button>
          </div>
        )}
        {log && titleField}
        {x.kind === "habit" && <HabitFields value={x} onChange={set} />}
        {!task && x.kind !== "habit" && (
          <div className="formGrid">
            <div className="dtField">
              {!writing && "Date"}
              <DateTimePicker
                kind="date"
                label="Date"
                max={journal ? todayKey() : undefined}
                value={x.date}
                onChange={(date) => set({ ...x, date })}
              />
            </div>
            {journal && (
              <div className="moodPick" role="radiogroup" aria-label="Mood">
                {moods.map((label, i) => (
                  <button
                    type="button"
                    role="radio"
                    key={label}
                    aria-checked={d.mood === i + 1}
                    onClick={() =>
                      update({ mood: d.mood === i + 1 ? undefined : i + 1 })
                    }
                  >
                    <span aria-hidden="true">{faces[i]}</span>
                    {label}
                  </button>
                ))}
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
        {journal && (
          <JournalTags
            tags={d.tags}
            known={knownTags}
            change={(tags) => update({ tags })}
          />
        )}
        {(task || journal || note) && (
          <textarea
            ref={descriptionRef}
            aria-label={journal ? "Journal text" : "Notes"}
            rows={1}
            placeholder={
              journal
                ? "What shaped your day?"
                : note
                  ? "Write a note…"
                  : "Description"
            }
            value={d.body || ""}
            onChange={(e) => update({ body: e.target.value })}
            onKeyDown={(e) => {
              if (!task || e.key !== "/" || e.nativeEvent.isComposing) return;
              const { value, selectionStart, selectionEnd } = e.currentTarget;
              const before = value.slice(0, selectionStart),
                after = value.slice(selectionEnd);
              if (selectionStart !== selectionEnd) return;
              if (!/(^|\n)$/.test(before) || !/^(\n|$)/.test(after)) return;
              e.preventDefault();
              update({ body: before.replace(/\n$/, "") + after });
              show(true);
              focusStep(steps.length);
            }}
          />
        )}
        {task && showSteps && (
          <div className="stepList" role="group" aria-label="Checklist items">
            {[...steps, { title: "", done: false }].map((s, i) => {
              const draft = i === steps.length;
              const removeStep = () =>
                update({ steps: steps.filter((_, j) => j !== i) });
              return (
                <div key={i} className="stepRow">
                  <input
                    type="checkbox"
                    disabled={!s.title.trim()}
                    checked={s.done}
                    aria-label={
                      draft ? "New checklist item" : "Complete " + s.title
                    }
                    onChange={() =>
                      update({
                        steps: steps.map((a, j) =>
                          j === i ? { ...a, done: !a.done } : a,
                        ),
                      })
                    }
                  />
                  <input
                    className={"stepText" + (s.done ? " completed" : "")}
                    value={s.title}
                    aria-label={
                      draft ? "Add checklist item" : "Step " + (i + 1)
                    }
                    placeholder={draft ? "Add checklist item" : ""}
                    onChange={(e) => {
                      const next = [...steps];
                      next[i] = { ...s, title: e.target.value };
                      update({ steps: next });
                    }}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return;
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (!s.title.trim()) return;
                        if (i + 1 < steps.length) {
                          const next = [...steps];
                          next.splice(i + 1, 0, { title: "", done: false });
                          update({ steps: next });
                        }
                        focusStep(i + 1);
                      }
                      if (
                        (e.key === "Backspace" || e.key === "Delete") &&
                        !s.title
                      ) {
                        e.preventDefault();
                        if (!draft) removeStep();
                        const left = steps.length - (draft ? 0 : 1);
                        if (!left) show(false);
                        focusStep(left ? Math.max(0, i - 1) : -1);
                      }
                    }}
                  />
                  {!draft && (
                    <button
                      type="button"
                      aria-label={"Remove step " + (i + 1)}
                      onClick={removeStep}
                    >
                      <X />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {task && attachments}
        {error && <Alert error>{error}</Alert>}
      </fieldset>
      <footer className="flex">
        {writing && (
          <fieldset className="writingMedia" disabled={saving}>
            {attachments}
          </fieldset>
        )}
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

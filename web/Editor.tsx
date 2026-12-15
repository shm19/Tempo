import { TaskSchedule } from "./TaskSchedule";
import "./TaskPane.css";
import { Ellipsis, ListChecks } from "lucide-react";
import { Dropdown } from "./Dropdown";
import { Priority } from "./Priority";
import { useRef, useState, useEffect } from "react";
import { Plus, Trash2, X, Pin, Play, Check } from "lucide-react";
import {
  reschedule,
  dayKey,
  faces,
  moods,
  type Data,
  type Draft,
  type Item,
} from "./model";
import { upload } from "./api";
import { Media, type AttachmentValue } from "./Media";
type Options = {
  guard?: React.RefObject<(() => boolean) | null>;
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
  const canLeave = () =>
    !busy &&
    ((x === value &&
      media.every((v) => typeof v === "number") &&
      media.length === (value.data.media || []).length &&
      !step) ||
      confirm("Discard unsaved changes?"));
  const dismiss = () => {
    if (canLeave()) close();
  };
  useEffect(() => {
    if (!task && !note && !journal) return;
    if (guard) guard.current = canLeave;
    function escape(e: KeyboardEvent) {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        document.querySelector(".quickDialog[open]")
      )
        return;
      if (more) actions(false);
      else if (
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
      if (guard) guard.current = null;
      window.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
    };
  });
  async function store(begin = false) {
    if (busy) return;
    if (journal && !d.mood) {
      fail("Choose a mood for this day.");
      return;
    }
    if (!x.title.trim() && !journal && !note) {
      fail("Add a title.");
      return;
    }
    save(true);
    try {
      const data = { ...d };
      if (task && step.trim())
        data.steps = [...steps, { title: step.trim(), done: false }];
      if (task || journal || note) {
        const ids: number[] = [];
        for (const file of media)
          ids.push(typeof file === "number" ? file : await upload(file));
        data.media = ids;
      }
      const saved = await put({
        ...x,
        title: x.title.trim() || (journal ? "Journal" : "Untitled note"),
        data,
      });
      close();
      if (begin) start(saved.id);
    } catch (e) {
      fail(String(e));
      save(false);
    }
  }
  function addStep() {
    if (step.trim()) {
      update({ steps: [...steps, { title: step.trim(), done: false }] });
      stepText("");
    }
  }
  const form = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void store();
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
            <TaskSchedule value={x} onChange={set} disabled={busy} />
            <span className="grow" />
            <Priority
              small
              disabled={busy}
              value={d.priority}
              change={(priority) => update({ priority })}
            />
            <div ref={actionBox} className="taskMore">
              <button
                type="button"
                aria-label="More task actions"
                aria-expanded={more}
                disabled={busy}
                onClick={() => actions(!more)}
              >
                <Ellipsis />
              </button>
              {more && (
                <div className="taskMorePanel">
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
                  {"id" in x && (
                    <button
                      type="button"
                      className="red"
                      onClick={async () => {
                        actions(false);
                        if (!confirm("Delete this task?")) return;
                        save(true);
                        try {
                          await remove(x);
                          close();
                        } catch (e) {
                          fail(String(e));
                          save(false);
                        }
                      }}
                    >
                      <Trash2 />
                      Delete task
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <small id="editorTitle">
              {"id" in x ? "Edit" : "New"} {journal ? "journal entry" : x.kind}
            </small>
            <span className="grow" />
          </>
        )}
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
        {!task && !journal && (
          <input
            className="titleInput"
            aria-label="Title"
            required={!note}
            placeholder={note ? "Untitled note" : "Title"}
            value={x.title}
            onChange={(e) => set({ ...x, title: e.target.value })}
          />
        )}
        {journal && (
          <>
            <h2>How did you feel?</h2>
            <Mood value={d.mood} onChange={(mood) => update({ mood })} />
          </>
        )}
        {x.kind === "habit" && (
          <label>
            Start date
            <input
              type="date"
              required
              max={[dayKey(new Date()), ...(d.days || [])].sort()[0]}
              value={x.date}
              onChange={(e) => set({ ...x, date: e.target.value })}
            />
          </label>
        )}
        {!task && x.kind !== "habit" && (
          <div className="formGrid">
            <label>
              Date
              <input
                type="date"
                required
                value={x.date}
                onChange={(e) =>
                  set(
                    reschedule({
                      ...x,
                      date: e.target.value,
                      data: { ...x.data, monthDay: undefined },
                    }),
                  )
                }
              />
            </label>
            {log && (
              <>
                <label>
                  List
                  <Dropdown
                    label="List"
                    value={d.list || "Inbox"}
                    onChange={(list) => update({ list })}
                    options={lists.map((l) => ({ label: l, value: l }))}
                  />
                </label>
                <label>
                  Start time
                  <input
                    type="time"
                    required={log}
                    value={d.time || ""}
                    onChange={(e) => update({ time: e.target.value })}
                  />
                </label>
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
              aria-label="Notes"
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
        {error && <p role="alert">{error}</p>}
      </fieldset>
      <footer className="flex">
        {task && (
          <Dropdown
            compact
            label="List"
            value={d.list || "Inbox"}
            onChange={(list) => update({ list })}
            disabled={busy}
            options={lists.map((label) => ({ value: label, label }))}
          />
        )}
        {!task && "id" in x && (
          <button
            type="button"
            disabled={busy}
            className="red"
            aria-label="Delete"
            onClick={async () => {
              if (confirm("Delete this " + x.kind + "?")) {
                try {
                  await remove(x);
                  close();
                } catch (e) {
                  fail(String(e));
                }
              }
            }}
          >
            <Trash2 />
          </button>
        )}
        <span className="grow" />
        {task && (
          <button
            disabled={busy}
            type="button"
            className="secondary"
            onClick={(e) => {
              if (e.currentTarget.form?.reportValidity()) void store(true);
            }}
          >
            <Play />
            Focus
          </button>
        )}
        <button className="primary" disabled={busy}>
          <Check />
          {saving ? "Saving…" : journal ? "Save entry" : "Save"}
        </button>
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

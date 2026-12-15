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
export function Editor({ value, lists, close, put, remove, start }: Options) {
  const [x, set] = useState(value),
    [media, attach] = useState<AttachmentValue[]>(value.data.media || []),
    [recording, record] = useState(false),
    [saving, save] = useState(false),
    [error, fail] = useState(""),
    [step, stepText] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  const d = x.data,
    task = x.kind === "task",
    log = ["focus", "activity"].includes(x.kind),
    journal = x.kind === "journal",
    note = x.kind === "note",
    steps = d.steps || [];
  const update = (v: Data) => set(reschedule({ ...x, data: { ...d, ...v } }));
  const busy = saving || recording;
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const dismiss = () => {
    if (
      !busy &&
      ((x === value &&
        media.every((v) => typeof v === "number") &&
        media.length === (value.data.media || []).length &&
        !step) ||
        confirm("Discard unsaved changes?"))
    )
      close();
  };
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
  return (
    <dialog
      aria-labelledby="editorTitle"
      className="editor"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void store();
        }}
      >
        <header className="flex">
          <small id="editorTitle">
            {"id" in x ? "Edit" : "New"} {journal ? "journal entry" : x.kind}
          </small>
          <span className="grow" />

          {task && (
            <button
              type="button"
              disabled={saving}
              aria-label="Pin task"
              aria-pressed={!!d.pinned}
              onClick={() => update({ pinned: !d.pinned })}
            >
              <Pin />
            </button>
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
          {!journal && (
            <input
              className="titleInput"
              aria-label="Title"
              autoFocus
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
          {x.kind !== "habit" && (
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
              {(task || log) && (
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
                    {log ? "Duration" : "Estimate"} (min)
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
              {task && (
                <>
                  <label>
                    Priority
                    <Priority
                      value={d.priority}
                      change={(priority) => update({ priority })}
                    />
                  </label>
                  <label>
                    Repeat
                    <Dropdown
                      label="Repeat"
                      value={d.repeat || ""}
                      options={[
                        { value: "", label: "Never" },
                        { value: "daily", label: "Daily" },
                        { value: "weekly", label: "Weekly · choose days" },
                        { value: "monthly", label: "Monthly" },
                      ]}
                      onChange={(v) =>
                        update({
                          repeat: v ? (v as Data["repeat"]) : undefined,
                          weekdays:
                            v === "weekly"
                              ? [
                                  new Date(
                                    (x.date || dayKey(new Date())) + "T12:00",
                                  ).getDay(),
                                ]
                              : undefined,
                          monthDay: undefined,
                        })
                      }
                    />
                  </label>
                  {d.repeat === "weekly" && (
                    <div
                      className="repeatDays flex wrap"
                      role="group"
                      aria-label="Repeat days"
                    >
                      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                        (name, index) => {
                          const days = d.weekdays || [];
                          const selected = days.includes(index);
                          return (
                            <button
                              key={name}
                              type="button"
                              aria-pressed={selected}
                              disabled={selected && days.length === 1}
                              onClick={() =>
                                update({
                                  weekdays: selected
                                    ? days.filter((n) => n !== index)
                                    : [...days, index],
                                })
                              }
                            >
                              {name}
                            </button>
                          );
                        },
                      )}
                    </div>
                  )}
                  <label>
                    Due date
                    <input
                      type="date"
                      value={d.due || ""}
                      onChange={(e) =>
                        update({ due: e.target.value || undefined })
                      }
                    />
                  </label>
                  <label>
                    Reminder
                    <input
                      type="datetime-local"
                      value={d.reminder || ""}
                      onChange={(e) =>
                        update({
                          reminder: e.target.value || undefined,
                          lead: undefined,
                        })
                      }
                    />
                  </label>
                </>
              )}
            </div>
          )}
          {task && (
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
                rows={task ? 3 : 9}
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
          {"id" in x && (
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
    </dialog>
  );
}

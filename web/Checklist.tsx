import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Data } from "./model";

type Steps = NonNullable<Data["steps"]>;
type Range = { anchor: number; head: number };
export function Checklist({
  steps,
  adding,
  change,
  focus,
  add,
  close,
  release,
}: {
  steps: Steps;
  adding: boolean;
  change: (steps: Steps) => void;
  focus: (row: number) => void;
  add: (on: boolean) => void;
  close: () => void;
  release: () => void;
}) {
  const [range, select] = useState<Range | null>(null);
  const dragged = useRef<number | null>(null);
  const low = range ? Math.min(range.anchor, range.head) : -1;
  const high = range
    ? Math.min(steps.length - 1, Math.max(range.anchor, range.head))
    : -2;
  const picked = (i: number) => i >= low && i <= high;
  const count = high - low + 1;
  const last = steps.length - 1;
  useEffect(() => {
    const drop = () => {
      dragged.current = null;
    };
    document.addEventListener("pointerup", drop);
    document.addEventListener("pointercancel", drop);
    return () => {
      document.removeEventListener("pointerup", drop);
      document.removeEventListener("pointercancel", drop);
    };
  }, []);
  function removeRows(from: number, to: number) {
    select(null);
    const left = steps.filter((_, i) => i < from || i > to);
    if (left.length !== steps.length) change(left);
    if (!left.length) return close();
    if (to >= last) add(false);
    focus(Math.max(0, from - 1));
  }
  function removeRange() {
    removeRows(low, high);
    release();
  }
  function copy(e: React.ClipboardEvent, cut: boolean) {
    if (!range) return;
    e.preventDefault();
    e.clipboardData.setData(
      "text/plain",
      steps
        .slice(low, high + 1)
        .map((s) => s.title)
        .join("\n"),
    );
    if (cut) removeRange();
  }
  function keyDown(e: React.KeyboardEvent<HTMLInputElement>, i: number) {
    if (e.nativeEvent.isComposing) return;
    const field = e.currentTarget;
    const erase = e.key === "Backspace" || e.key === "Delete";
    if (range && erase) {
      e.preventDefault();
      return removeRange();
    }
    if (range && e.key === "Escape") {
      e.preventDefault();
      return select(null);
    }
    if (e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      if (last < 0) return;
      e.preventDefault();
      const from = range ?? { anchor: Math.min(i, last), head: i };
      const head = from.head + (e.key === "ArrowUp" ? -1 : 1);
      return select({
        anchor: from.anchor,
        head: Math.max(0, Math.min(last, head)),
      });
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a") {
      const whole =
        field.selectionStart === 0 && field.selectionEnd === field.value.length;
      if (!whole || last < 0) return;
      e.preventDefault();
      return select({ anchor: 0, head: last });
    }
    const modifier = ["Shift", "Meta", "Control", "Alt"].includes(e.key);
    if (range && !modifier && !e.metaKey && !e.ctrlKey) select(null);
    const title = steps[i]?.title ?? "";
    if (e.key === "Enter") {
      e.preventDefault();
      if (!title.trim()) return;
      if (i < last)
        change([
          ...steps.slice(0, i + 1),
          { title: "", done: false },
          ...steps.slice(i + 1),
        ]);
      else add(true);
      focus(i + 1);
    }
    if (erase && !title.trim()) {
      e.preventDefault();
      removeRows(i, i);
    }
  }
  return (
    <div
      className="stepList"
      role="group"
      aria-label="Checklist items"
      onCopy={(e) => copy(e, false)}
      onCut={(e) => copy(e, true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) select(null);
      }}
    >
      {[...steps, ...(adding ? [{ title: "", done: false }] : [])].map(
        (s, i) => {
          const draft = i === steps.length;
          return (
            <div
              key={i}
              className="stepRow"
              data-picked={picked(i) || undefined}
              onPointerEnter={(e) => {
                if (e.buttons !== 1 || dragged.current === null) return;
                if (i !== dragged.current || range)
                  select({
                    anchor: Math.min(dragged.current, last),
                    head: Math.min(i, last),
                  });
              }}
            >
              <input
                type="checkbox"
                disabled={!s.title.trim()}
                checked={s.done}
                aria-label={
                  draft ? "New checklist item" : "Complete " + s.title
                }
                onChange={() =>
                  change(
                    steps.map((a, j) =>
                      j === i || (picked(i) && picked(j))
                        ? { ...a, done: !s.done }
                        : a,
                    ),
                  )
                }
              />
              <input
                className={"stepText" + (s.done ? " completed" : "")}
                value={s.title}
                aria-label={draft ? "Add checklist item" : "Step " + (i + 1)}
                placeholder={draft ? "Add checklist item" : ""}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  if (!e.shiftKey || last < 0) {
                    select(null);
                    dragged.current = e.pointerType === "touch" ? null : i;
                    return;
                  }
                  const rows = [
                    ...e.currentTarget
                      .closest(".stepList")!
                      .querySelectorAll(".stepText"),
                  ];
                  const from = rows.indexOf(document.activeElement!);
                  if (!range && (from < 0 || from === i)) return;
                  select({
                    anchor: Math.min(last, range?.anchor ?? from),
                    head: Math.min(last, i),
                  });
                }}
                onMouseDown={(e) => {
                  const list = e.currentTarget.closest(".stepList")!;
                  if (
                    e.shiftKey &&
                    e.currentTarget !== document.activeElement &&
                    list.contains(document.activeElement)
                  )
                    e.preventDefault();
                }}
                onChange={(e) => {
                  const next = [...steps];
                  next[i] = { ...s, title: e.target.value };
                  change(next);
                }}
                onKeyDown={(e) => keyDown(e, i)}
              />
              {!draft && (
                <button
                  type="button"
                  aria-label={"Remove step " + (i + 1)}
                  onClick={() => {
                    select(null);
                    change(steps.filter((_, j) => j !== i));
                    if (!last && !adding) close();
                  }}
                >
                  <X />
                </button>
              )}
            </div>
          );
        },
      )}
      <small className="stepHint" role="status">
        {range &&
          count +
            (count === 1 ? " item" : " items") +
            " selected · Delete removes, ⌘C copies, Esc cancels"}
      </small>
    </div>
  );
}

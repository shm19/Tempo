import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { Check } from "lucide-react";
import { composing } from "./CaptureField";
import { listOptions } from "./EmojiPicker";
import { priorityNames, priorityOptions } from "./Priority";
import { usePicker } from "./usePicker";
import "./Dropdown.css";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const gap = (text: string) => text.replace(/\s{2,}/g, " ").trim();

const priorityToken = () => /(^|\s)!(high|medium|low|none)(?=\s|$)/gi;
const listToken = (name: string) =>
  new RegExp("(^|\\s)~" + escape(name) + "(?=\\s|$)", "gi");

export function dropToken(text: string, lists: string[], kind: "~" | "!") {
  let title = text;
  if (kind === "!") title = title.replace(priorityToken(), "$1");
  else for (const name of lists) title = title.replace(listToken(name), "$1");
  return gap(title);
}

export function extractTokens(text: string, lists: string[]) {
  let title = text;
  let list: string | undefined;
  let priority: number | undefined;
  const names = [...lists].sort((a, b) => b.length - a.length);
  for (const name of names) {
    const re = listToken(name);
    if (re.test(title)) {
      list ??= name;
      title = title.replace(re, "$1");
    }
  }
  const re = priorityToken();
  for (const m of title.matchAll(re))
    priority = priorityNames.findIndex(
      (n) => n.toLowerCase() === m[2].toLowerCase(),
    );
  title = title.replace(re, "$1");
  return { title: gap(title), list, priority };
}

export function extractCategory(text: string, names: string[]) {
  let list: string | undefined;
  for (const name of [...names].sort((a, b) => b.length - a.length))
    if (listToken(name).test(text)) {
      list = name;
      break;
    }
  return { title: dropToken(text, names, "~"), list };
}

export function useTokenMenu({
  title,
  set,
  field,
  lists,
  list,
  priority,
  options: choices,
  label = "Lists",
}: {
  title: string;
  set: (text: string) => void;
  field: RefObject<HTMLInputElement | null>;
  lists: string[];
  list: string;
  priority?: number;
  options?: ReturnType<typeof listOptions>;
  label?: string;
}) {
  const id = useId();
  const popup = useRef<HTMLSpanElement>(null);
  const [shut, close] = useState<string | null>(null);
  const [, tick] = useState(0);
  const [cursor, move] = useState({ key: "", index: 0 });
  const caret = Math.min(
    field.current?.selectionStart ?? title.length,
    title.length,
  );
  const match = (
    priority === undefined ? /(^|\s)(~)([^\s~]*)$/ : /(^|\s)([~!])([^\s~!]*)$/
  ).exec(title.slice(0, caret));
  const start = match ? match.index + match[1].length : 0;
  const query = match?.[3].toLowerCase() ?? "";
  const options = !match
    ? []
    : (match[2] === "~"
        ? (choices ?? listOptions(lists))
        : priorityOptions
      ).filter((o) => o.label.toLowerCase().includes(query));
  const open = !!match && options.length > 0 && shut !== title;
  const key = match ? match[2] + query : "";
  const active = Math.min(
    cursor.key === key ? cursor.index : 0,
    options.length - 1,
  );
  const checked = match?.[2] === "~" ? list : String(priority);
  usePicker(open, field, popup, () => close(title), "listbox");
  useLayoutEffect(() => {
    if (open)
      popup.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
  }, [open, active]);
  function pick(index: number) {
    const o = options[index];
    const before = title.slice(0, start) + match![2] + o.label + " ";
    const next = before + title.slice(caret).replace(/^\s+/, "");
    set(next);
    close(next);
    requestAnimationFrame(() =>
      field.current?.setSelectionRange(before.length, before.length),
    );
  }
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (
      !open ||
      composing(e) ||
      e.shiftKey ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    const step = (to: number) => {
      e.preventDefault();
      move({ key, index: (to + options.length) % options.length });
    };
    if (e.key === "ArrowDown") step(active + 1);
    else if (e.key === "ArrowUp") step(active - 1);
    else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(title);
    }
  }
  const menu = open && (
    <span
      id={id}
      ref={popup}
      role="listbox"
      aria-label={match![2] === "~" ? label : "Priority"}
      popover="manual"
      className="pickerMenu"
    >
      {options.map((o, i) => (
        <span
          key={o.value}
          id={id + "-" + i}
          role="option"
          aria-selected={i === active}
          className={i === active ? "pickerActive" : ""}
          onMouseDown={(e) => e.preventDefault()}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse") move({ key, index: i });
          }}
          onClick={() => pick(i)}
        >
          {o.icon}
          <span>{o.label}</span>
          {o.value === checked && (
            <>
              <Check className="pickerCheck" aria-hidden="true" />
              <span className="tokenCurrent">current</span>
            </>
          )}
        </span>
      ))}
    </span>
  );
  const inputProps = {
    role: "combobox",
    "aria-expanded": open,
    "aria-autocomplete": "list" as const,
    "aria-controls": open ? id : undefined,
    "aria-activedescendant": open ? id + "-" + active : undefined,
    onSelect: () => tick((n) => n + 1),
  };
  return { menu, onKeyDown, inputProps };
}

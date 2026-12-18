import { usePicker } from "./usePicker";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import "./Dropdown.css";

export const gridColumns = 6;
type Option = { value: string; label: string; icon?: ReactNode };
type Props = {
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
  disabled?: boolean;
  compact?: boolean;
  iconOnly?: boolean;
  grid?: boolean;
};

export function Dropdown({
  label,
  value,
  options,
  onChange,
  disabled,
  compact,
  iconOnly,
  grid,
}: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLSpanElement>(null);
  const search = useRef({ text: "", at: 0 });
  const [cursor, move] = useState<number | null>(null);
  const selected = options.findIndex((o) => o.value === value);
  const current = options[selected];
  const open = cursor !== null && !disabled && options.length > 0;
  const active = Math.min(cursor ?? Math.max(selected, 0), options.length - 1);
  function close() {
    search.current.text = "";
    move(null);
  }
  function select(option: Option) {
    close();
    trigger.current?.focus({ preventScroll: true });
    onChange(option.value);
  }
  usePicker(open, trigger, popup, close, "listbox");
  const columns = grid ? gridColumns : 1;
  useLayoutEffect(() => {
    if (open)
      popup.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
  }, [active, open]);
  function key(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "Tab") {
      close();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape" && !open) return;
    if (
      ![
        "ArrowUp",
        "ArrowDown",
        "Home",
        "End",
        "Enter",
        " ",
        "Escape",
        ...(grid ? ["ArrowLeft", "ArrowRight"] : []),
      ].includes(e.key) &&
      e.key.length !== 1
    )
      return;
    e.preventDefault();
    e.stopPropagation();
    switch (e.key) {
      case "Escape":
        close();
        break;
      case "Enter":
      case " ":
        if (open) select(options[active]);
        else move(active);
        break;
      case "ArrowLeft":
        move(Math.max(0, active - 1));
        break;
      case "ArrowRight":
        move(Math.min(options.length - 1, active + 1));
        break;
      case "ArrowUp":
        move(Math.max(0, active - columns));
        break;
      case "ArrowDown":
        move(Math.min(options.length - 1, active + columns));
        break;
      case "Home":
        move(0);
        break;
      case "End":
        move(options.length - 1);
        break;
      default: {
        const now = Date.now();
        const text =
          (now - search.current.at < 650 ? search.current.text : "") +
          e.key.toLocaleLowerCase();
        search.current = { text, at: now };
        const match = options.findIndex((x) =>
          x.label.toLocaleLowerCase().startsWith(text),
        );
        if (match !== -1) move(match);
      }
    }
  }
  return (
    <span
      className={
        "picker" +
        (compact ? " pickerSmall" : "") +
        (iconOnly ? " pickerIcon" : "")
      }
    >
      <button
        type="button"
        ref={trigger}
        className="pickerTrigger"
        role="combobox"
        aria-label={label}
        title={iconOnly ? label + " · " + current?.label : current?.label}
        aria-describedby={id + "-value"}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? id + "-" + active : undefined}
        disabled={disabled || !options.length}
        onKeyDown={key}
        onClick={(e) => {
          e.currentTarget.focus({ preventScroll: true });
          if (open) close();
          else move(active);
        }}
      >
        {current?.icon}
        <span id={id + "-value"} className="pickerValue">
          {current?.label || label}
        </span>
        {!iconOnly && <ChevronDown className="pickerArrow" />}
      </button>
      {open && (
        <span
          id={id}
          ref={popup}
          role="listbox"
          aria-label={label}
          popover="manual"
          className={"pickerMenu" + (grid ? " pickerGrid" : "")}
          style={
            grid
              ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }
              : undefined
          }
        >
          {options.map((o, i) => (
            <span
              key={o.value}
              id={id + "-" + i}
              role="option"
              aria-selected={i === selected}
              className={i === active ? "pickerActive" : ""}
              onMouseDown={(e) => e.preventDefault()}
              onPointerMove={(e) => {
                if (e.pointerType === "mouse") move(i);
              }}
              onClick={(e) => {
                e.preventDefault();
                select(o);
              }}
            >
              {o.icon}
              <span>{o.label}</span>
              {i === selected && <Check className="pickerCheck" />}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ListFilter } from "lucide-react";
import "./FilterMenu.css";

export function useStoredList(key: string, valid?: string[]) {
  const [list, set] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
      return Array.isArray(saved) ? saved.map(String) : [];
    } catch {
      return [];
    }
  });
  const save = (next: string[]) => {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  };
  return [valid ? list.filter((n) => valid.includes(n)) : list, save] as const;
}

export const pickSummary = (picked: string[], all: number, noun: string) =>
  picked.length >= all
    ? ""
    : !picked.length
      ? "No " + noun
      : picked.length === 1
        ? picked[0]
        : picked.length + " " + noun;

export function FilterMenu({
  label,
  summary,
  children,
}: {
  label: string;
  summary?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    wrap.current
      ?.querySelector<HTMLElement>(".filterMenu :is(input, button):enabled")
      ?.focus();
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  return (
    <div
      className="filterWrap"
      ref={wrap}
      onBlur={(e) => {
        if (open && !wrap.current?.contains(e.relatedTarget as Node | null))
          setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.stopPropagation();
        setOpen(false);
        wrap.current?.querySelector("button")?.focus();
      }}
    >
      <button
        className={"filterBtn " + (summary ? "primary" : "secondary")}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <ListFilter />
        <span>Filter</span>
        {summary && <span className="fchip">{summary}</span>}
      </button>
      {open && (
        <div
          className="filterMenu"
          role="dialog"
          aria-label={label}
          tabIndex={-1}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export type FilterOption = {
  value: string;
  label: string;
  icon?: ReactNode;
  count?: number;
};

export function FilterSection({
  title,
  options,
  picked,
  change,
}: {
  title: string;
  options: FilterOption[];
  picked: string[];
  change: (next: string[]) => void;
}) {
  const values = options.map((o) => o.value);
  const all = values.every((v) => picked.includes(v));
  return (
    <section aria-label={title}>
      <div className="fhead">
        <span>{title}</span>
        <button className="ghost" disabled={all} onClick={() => change(values)}>
          All
        </button>
        <button
          className="ghost"
          disabled={!picked.length}
          onClick={() => change([])}
        >
          Clear
        </button>
      </div>
      {options.map((o) => (
        <label
          className={"fopt" + (o.count === 0 ? " zero" : "")}
          key={o.value}
        >
          <input
            type="checkbox"
            checked={picked.includes(o.value)}
            onChange={(e) =>
              change(
                e.target.checked
                  ? [...picked, o.value]
                  : picked.filter((v) => v !== o.value),
              )
            }
          />
          {o.icon !== undefined && (
            <span className="emo" aria-hidden="true">
              {o.icon}
            </span>
          )}
          <span className="n">{o.label}</span>
          {o.count !== undefined && <small>{o.count}</small>}
        </label>
      ))}
    </section>
  );
}

export function FilterChoice({
  title,
  options,
  value,
  change,
  any = "Any",
}: {
  title: string;
  options: FilterOption[];
  value: string;
  change: (next: string) => void;
  any?: string;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={title}>
      <div className="fhead">
        <span>{title}</span>
      </div>
      <div className="fseg">
        {[{ value: "", label: any } as FilterOption, ...options].map((o) => (
          <label className="fpill" key={o.value}>
            <input
              type="radio"
              name={name}
              checked={value === o.value}
              onChange={() => change(o.value)}
            />
            {o.icon !== undefined && (
              <span className="emo" aria-hidden="true">
                {o.icon}
              </span>
            )}
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

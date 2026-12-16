import { useLayoutEffect, useRef, type ReactNode } from "react";

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  className = "pl-tabs",
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (next: T) => void;
  disabled?: boolean;
  className?: string;
}) {
  const group = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = group.current;
    if (!el) return;
    const measure = () => {
      const active = el.querySelector<HTMLButtonElement>(
        'button[aria-pressed="true"]',
      );
      if (!active || !active.offsetWidth) {
        delete el.dataset.sliding;
        return;
      }
      el.style.setProperty("--tab-left", active.offsetLeft + "px");
      el.style.setProperty("--tab-width", active.offsetWidth + "px");
      el.dataset.sliding = "true";
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    el.querySelectorAll("button").forEach((x) => observer.observe(x));
    return () => observer.disconnect();
  });
  return (
    <div ref={group} className={className} role="group" aria-label={label}>
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          onKeyDown={(e) => {
            if (
              e.altKey ||
              e.ctrlKey ||
              e.metaKey ||
              e.shiftKey ||
              e.nativeEvent.isComposing
            )
              return;
            const n = options.length;
            const next =
              e.key === "ArrowLeft"
                ? (index + n - 1) % n
                : e.key === "ArrowRight"
                  ? (index + 1) % n
                  : e.key === "Home"
                    ? 0
                    : e.key === "End"
                      ? n - 1
                      : -1;
            if (next < 0) return;
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.parentElement
              ?.querySelectorAll("button")
              [next]?.focus();
            if (options[next].value !== value) onChange(options[next].value);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

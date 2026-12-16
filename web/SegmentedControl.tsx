import type { ReactNode } from "react";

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
  return (
    <div className={className} role="group" aria-label={label}>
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

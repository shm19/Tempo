import {
  useId,
  useRef,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { CornerDownLeft, Plus } from "lucide-react";

export const composing = (e: KeyboardEvent<HTMLElement>) =>
  e.nativeEvent.isComposing || e.keyCode === 229;

export function CaptureField({
  value,
  set,
  submit,
  label,
  placeholder,
  buttonLabel,
  disabled,
  inputRef,
  trailing,
  details,
  hint,
  className,
  onKeyDown,
  inputProps,
  children,
}: {
  value: string;
  set: (text: string) => void;
  submit: () => unknown;
  label: string;
  placeholder: string;
  buttonLabel?: string;
  disabled?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  trailing?: ReactNode;
  details?: { label: string; open: () => void };
  hint?: string;
  className?: string;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
  children?: ReactNode;
}) {
  const hintId = useId();
  const busy = useRef(false);
  function run() {
    if (busy.current) return;
    const result = submit();
    if (!(result instanceof Promise)) return;
    busy.current = true;
    void result.then(
      () => (busy.current = false),
      () => (busy.current = false),
    );
  }
  return (
    <div className={className ? "capture " + className : "capture"}>
      <form
        className="flex"
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
      >
        <Plus />
        <input
          className="grow"
          dir="auto"
          autoComplete="off"
          {...inputProps}
          aria-label={label}
          aria-describedby={hint ? hintId : undefined}
          placeholder={placeholder}
          ref={inputRef}
          readOnly={disabled}
          value={value}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.defaultPrevented || e.key !== "Enter" || composing(e)) return;
            e.preventDefault();
            run();
          }}
        />
        {trailing}
        {details && (
          <button
            type="button"
            className="secondary captureDetails"
            disabled={disabled}
            onClick={details.open}
          >
            <Plus />
            <span>{details.label}</span>
          </button>
        )}
        {buttonLabel && (
          <button aria-label={buttonLabel} disabled={disabled || !value.trim()}>
            <CornerDownLeft />
          </button>
        )}
      </form>
      {hint && (
        <small id={hintId} className="addHint">
          {hint}
        </small>
      )}
      {children}
    </div>
  );
}

import type { Ref } from "react";
import { CornerDownLeft, Plus } from "lucide-react";

export function CaptureField({
  value,
  set,
  submit,
  label,
  placeholder,
  buttonLabel,
  disabled,
  inputRef,
}: {
  value: string;
  set: (text: string) => void;
  submit: () => void;
  label: string;
  placeholder: string;
  buttonLabel: string;
  disabled?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <div className="capture">
      <form
        className="flex"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Plus />
        <input
          className="grow"
          dir="auto"
          autoComplete="off"
          aria-label={label}
          placeholder={placeholder}
          ref={inputRef}
          disabled={disabled}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
        <button aria-label={buttonLabel} disabled={disabled || !value.trim()}>
          <CornerDownLeft />
        </button>
      </form>
    </div>
  );
}

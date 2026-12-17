import { Check, X } from "lucide-react";

export function NewGroupForm({
  value,
  set,
  submit,
  cancel,
  busy,
  className,
  label = "Group name",
}: {
  value: string;
  set: (s: string) => void;
  submit: () => void;
  cancel: () => void;
  busy?: boolean;
  className?: string;
  label?: string;
}) {
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        autoFocus
        maxLength={80}
        placeholder={label}
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <button disabled={busy || !value.trim()} className="primary">
        <Check />
        Create
      </button>
      <button type="button" onClick={cancel}>
        <X />
        Cancel
      </button>
    </form>
  );
}

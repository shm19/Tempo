import { Check, X } from "lucide-react";

export function NewGroupForm({
  value,
  set,
  submit,
  cancel,
  busy,
  className,
}: {
  value: string;
  set: (s: string) => void;
  submit: () => void;
  cancel: () => void;
  busy?: boolean;
  className?: string;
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
        placeholder="Group name"
        aria-label="Group name"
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

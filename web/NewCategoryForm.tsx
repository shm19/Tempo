import { Check, X } from "lucide-react";
import "./NewCategoryForm.css";

export function NewCategoryForm({
  value,
  set,
  submit,
  cancel,
  busy,
  className,
  label = "Category name",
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
      className={"newCategory " + (className ?? "")}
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

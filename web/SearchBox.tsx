import { Search } from "lucide-react";
import type { KeyboardEventHandler } from "react";
import "./SearchBox.css";

export function SearchBox({
  value,
  set,
  label,
  placeholder = label + "…",
  autoFocus,
  onKeyDown,
}: {
  value: string;
  set: (s: string) => void;
  label: string;
  placeholder?: string;
  autoFocus?: boolean;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
}) {
  return (
    <label className="searchBox">
      <Search />
      <input
        autoFocus={autoFocus}
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
        onKeyDown={onKeyDown}
      />
    </label>
  );
}

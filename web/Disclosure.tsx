import { useState, type ButtonHTMLAttributes } from "react";
import { ChevronRight } from "lucide-react";

export const stored = {
  get(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      return;
    }
  },
};
export function useRemembered(key: string) {
  const [open, setOpen] = useState(() => stored.get(key) !== "no");
  const set = (value: boolean) => {
    stored.set(key, value ? "yes" : "no");
    setOpen(value);
  };
  return [open, set] as const;
}
type Props = {
  open: boolean;
  controls?: string;
} & Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-expanded" | "aria-controls"
>;
export function Disclosure({
  open,
  controls,
  className = "",
  children,
  ...rest
}: Props) {
  return (
    <button
      {...rest}
      className={("disclosure " + className).trim()}
      aria-expanded={open}
      aria-controls={controls}
    >
      <ChevronRight />
      {children}
    </button>
  );
}

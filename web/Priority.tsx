import { Flag } from "lucide-react";
import { Dropdown } from "./Dropdown";
export const priorityNames = ["None", "Low", "Medium", "High"];
export const levels = [3, 2, 1, 0];
export function PriorityFlag({ level = 0 }: { level?: number }) {
  return (
    <Flag
      className={"priorityFlag level" + level}
      aria-label={level ? priorityNames[level] + " priority" : "No priority"}
      role="img"
      fill={level ? "currentColor" : "none"}
    />
  );
}
export const priorityOptions = levels.map((level) => ({
  value: String(level),
  label: priorityNames[level],
  icon: (
    <Flag
      aria-hidden="true"
      className={"priorityFlag level" + level}
      fill={level ? "currentColor" : "none"}
    />
  ),
}));
export function Priority({
  value = 0,
  change,
  small = false,
  disabled = false,
}: {
  value?: number;
  change: (p: number) => void;
  small?: boolean;
  disabled?: boolean;
}) {
  return (
    <Dropdown
      label="Priority"
      value={String(value)}
      onChange={(v) => change(Number(v))}
      options={priorityOptions}
      compact={small}
      disabled={disabled}
      iconOnly={small}
    />
  );
}

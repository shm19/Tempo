import { Check, Dot } from "lucide-react";

export function NoSpendLine({
  marked = false,
  mark,
  undo,
}: {
  marked?: boolean;
  mark: () => void;
  undo?: () => void;
}) {
  return (
    <p className={"todayLine" + (marked ? " ok" : "")}>
      {marked ? <Check /> : <Dot />}
      <span role={marked ? "status" : undefined}>
        {marked ? "No spend today" : "Nothing added for today"}
      </span>
      <span aria-hidden="true">·</span>
      <button className="ghost" onClick={marked ? undo : mark}>
        {marked ? "Undo" : "No spend today"}
      </button>
    </p>
  );
}

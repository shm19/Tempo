import { useCalendar } from "./CalendarContext";
import "./TaskSchedule.css";
const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function Weekdays({
  value,
  onChange,
}: {
  value: number[];
  onChange: (days: number[]) => void;
}) {
  const { weekdayIndexes } = useCalendar();
  return (
    <div className="tsWeekdays" role="group" aria-label="Repeat days">
      {weekdayIndexes(0).map((i) => {
        const name = names[i];
        const checked = value.includes(i);
        return (
          <button
            type="button"
            key={name}
            aria-pressed={checked}
            disabled={checked && value.length === 1}
            onClick={() =>
              onChange(checked ? value.filter((d) => d !== i) : [...value, i])
            }
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}

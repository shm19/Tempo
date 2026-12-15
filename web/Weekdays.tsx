import "./TaskSchedule.css";

export function Weekdays({
  value,
  onChange,
}: {
  value: number[];
  onChange: (days: number[]) => void;
}) {
  return (
    <div className="tsWeekdays" role="group" aria-label="Repeat days">
      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name, i) => {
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

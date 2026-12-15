import { Target, X } from "lucide-react";
import { Dropdown } from "./Dropdown";
import { Weekdays } from "./Weekdays";
import { dayKey, type Data, type Draft } from "./model";
import "./HabitFields.css";

const icons = [
  { value: "", label: "Automatic", icon: <Target /> },
  ...[
    ["☀️", "Morning"],
    ["📖", "Read"],
    ["💧", "Water"],
    ["🧘", "Meditate"],
    ["😊", "Feel good"],
    ["🚶", "Walk"],
    ["🏃", "Run"],
    ["🏋️", "Exercise"],
    ["🎸", "Music"],
    ["✍️", "Journal"],
    ["📈", "Trading"],
    ["🌱", "Growth"],
    ["🍎", "Nutrition"],
    ["💻", "Study"],
    ["🌙", "Sleep"],
    ["❤️", "Heart"],
  ].map(([value, label]) => ({
    value,
    label,
    icon: <span aria-hidden="true">{value}</span>,
  })),
];
const frequencies = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "interval", label: "Custom interval" },
];

export function HabitFields({
  value,
  onChange,
}: {
  value: Draft;
  onChange: (x: Draft) => void;
}) {
  const { data } = value;
  const frequency = data.frequency ?? "daily";
  const today = dayKey(new Date());
  const latestStart = [
    today,
    ...(data.days ?? []),
    ...Object.keys(data.progress ?? {}),
  ].sort()[0];
  function update(patch: Data) {
    onChange({ ...value, data: { ...data, ...patch } });
  }
  function changeFrequency(next: string) {
    if (next === frequency) return;
    update({
      frequency: next as Data["frequency"],
      weekdays:
        next === "weekly"
          ? [new Date((value.date || today) + "T12:00").getDay()]
          : undefined,
      interval: next === "interval" ? 2 : undefined,
    });
  }
  return (
    <>
      <div className="habitName">
        <Dropdown
          iconOnly
          label="Habit icon"
          options={
            data.icon && !icons.some((o) => o.value === data.icon)
              ? [
                  ...icons,
                  {
                    value: data.icon,
                    label: "Current icon",
                    icon: <span>{data.icon}</span>,
                  },
                ]
              : icons
          }
          value={data.icon ?? ""}
          onChange={(icon) => update({ icon: icon || undefined })}
        />
        <input
          className="titleInput"
          aria-label="Title"
          placeholder="Habit name"
          required
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
        />
      </div>
      <div className="formGrid habitSetup">
        <label>
          Start date
          <input
            type="date"
            required
            max={latestStart}
            value={value.date}
            onChange={(e) => onChange({ ...value, date: e.target.value })}
          />
        </label>
        <label>
          Frequency
          <Dropdown
            label="Frequency"
            options={frequencies}
            value={frequency}
            onChange={changeFrequency}
          />
        </label>
        {frequency === "weekly" && (
          <Weekdays
            value={data.weekdays ?? []}
            onChange={(weekdays) => update({ weekdays })}
          />
        )}
        {frequency === "interval" && (
          <label className="habitInterval">
            Repeat every (days)
            <input
              type="number"
              required
              min={1}
              max={365}
              defaultValue={data.interval ?? 2}
              onChange={(e) =>
                update({ interval: e.target.valueAsNumber || undefined })
              }
            />
          </label>
        )}
        <label>
          Check-ins per day
          <input
            type="number"
            required
            min={1}
            max={99}
            defaultValue={data.goal ?? 1}
            onChange={(e) =>
              update({ goal: e.target.valueAsNumber || undefined })
            }
          />
        </label>
        <div className="habitReminder">
          <label>
            In-app reminder (optional)
            <input
              type="time"
              value={data.habitReminder ?? ""}
              onChange={(e) =>
                update({ habitReminder: e.target.value || undefined })
              }
            />
          </label>
          {data.habitReminder && (
            <button
              type="button"
              aria-label="Clear reminder"
              title="Clear reminder"
              onClick={() => update({ habitReminder: undefined })}
            >
              <X />
            </button>
          )}
        </div>
        {frequency === "weekly" && (
          <small className="weeklyPlan" aria-live="polite">
            {(data.weekdays?.length || 0) * (data.goal || 1)} per week ·{" "}
            {data.weekdays?.length}{" "}
            {data.weekdays?.length === 1 ? "day" : "days"} × {data.goal || 1}{" "}
            per day
          </small>
        )}
      </div>
    </>
  );
}

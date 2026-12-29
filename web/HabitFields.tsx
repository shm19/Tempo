import { todayKey } from "./clock";
import { EmojiPicker } from "./EmojiPicker";
import { DateTimePicker } from "./DateTimePicker";
import { Target } from "lucide-react";
import { Dropdown } from "./Dropdown";
import { Weekdays } from "./Weekdays";
import { type Data, type Draft } from "./model";
import "./HabitFields.css";

const frequencies = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
];

export function HabitFields({
  value,
  onChange,
}: {
  value: Draft;
  onChange: (x: Draft) => void;
}) {
  const { data } = value;
  const frequency = data.frequency === "weekly" ? "weekly" : "daily";
  const today = todayKey();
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
    });
  }
  return (
    <>
      <div className="habitName">
        <EmojiPicker
          label="Habit icon"
          fallback={<Target />}
          value={data.icon}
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
        <div className="dtField">
          Start date
          <DateTimePicker
            kind="date"
            label="Start date"
            value={value.date}
            onChange={(date) => onChange({ ...value, date })}
            max={latestStart}
          />
        </div>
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
          <div className="dtField">
            In-app reminder (optional)
            <DateTimePicker
              kind="time"
              label="In-app reminder (optional)"
              value={data.habitReminder ?? ""}
              onChange={(v) => update({ habitReminder: v || undefined })}
              clearable
            />
          </div>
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

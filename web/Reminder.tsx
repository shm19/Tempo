import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { spendingReminderOf, todayDone } from "./expenseData";
import { habitDue, journalFor, timeNow, type Props } from "./model";
export function Reminder({
  items,
  today,
  edit,
  go,
  addToday,
}: Props & { go?: (page: string) => void; addToday?: () => void }) {
  const [clock, update] = useState(timeNow);
  const [dismissed, hide] = useState<string[]>([]);
  useEffect(() => {
    const t = setInterval(() => update(timeNow()), 15000);
    return () => clearInterval(t);
  }, []);
  const at = items.find((x) => x.kind === "settings")?.data.reminder ?? "22:00";
  const task = items
    .filter(
      (x) =>
        x.kind === "task" &&
        !x.data.done &&
        x.data.reminder &&
        x.data.reminder.startsWith(today + "T") &&
        x.data.reminder <= today + "T" + clock &&
        !dismissed.includes(x.id + "/" + x.data.reminder),
    )
    .sort((a, b) =>
      (b.data.reminder || "").localeCompare(a.data.reminder || ""),
    )[0];
  const habit = items.find(
    (x) =>
      x.kind === "habit" &&
      x.data.habitReminder &&
      x.data.habitReminder <= clock &&
      habitDue(x, today) &&
      !x.data.days?.includes(today) &&
      !dismissed.includes(x.id + "/" + today + "/" + x.data.habitReminder),
  );
  const spendAt = spendingReminderOf(
    items.find((x) => x.kind === "settings")?.data ?? {},
  );
  const spendKey = "spend/" + today;
  const alert = task || habit;
  const key = task
    ? task.id + "/" + task.data.reminder
    : habit
      ? habit.id + "/" + today + "/" + habit.data.habitReminder
      : today + "/" + at;
  useEffect(() => {
    let live = true;
    const play = () => {
      if (localStorage.getItem("tempo-chime") !== "on") return;
      const pending = () =>
        live &&
        !!alert &&
        localStorage.getItem("tempo-chime") === "on" &&
        !sessionStorage.getItem("chime:" + key);
      if (pending())
        void chime(pending, () => sessionStorage.setItem("chime:" + key, "1"));
      else if (!audio || audio.state !== "running") void armAudio();
    };
    if (alert) play();
    window.addEventListener("pointerdown", play);
    window.addEventListener("keydown", play);
    return () => {
      live = false;
      window.removeEventListener("pointerdown", play);
      window.removeEventListener("keydown", play);
    };
  }, [key, alert]);
  const journalDue =
    !!at &&
    at <= clock &&
    !dismissed.includes(key) &&
    !items.some((x) => x.kind === "journal" && x.date === today);
  const spendDue =
    !!addToday &&
    !!spendAt &&
    spendAt <= clock &&
    !dismissed.includes(spendKey) &&
    !sessionStorage.getItem(spendKey) &&
    !todayDone(items, today);
  if (!alert && !journalDue && !spendDue) return null;
  const spending = !alert && spendDue;
  return (
    <div className="flex reminder" role="status">
      <Bell />
      <button
        className="grow"
        onClick={() =>
          spending
            ? addToday?.()
            : !task && habit && go
              ? go("Habits")
              : edit(alert || journalFor(items, today))
        }
      >
        {task
          ? task.data.reminder?.slice(-5) + " · " + task.title
          : habit
            ? habit.data.habitReminder + " · " + habit.title + " · Check in"
            : spending
              ? "Today’s spending isn’t added yet. Add it now."
              : "How was your day? Write a journal entry."}
      </button>
      <button
        aria-label="Dismiss reminder"
        onClick={() => {
          if (spending) sessionStorage.setItem(spendKey, "1");
          hide([...dismissed, spending ? spendKey : key]);
        }}
      >
        <X />
      </button>
    </div>
  );
}

let audio: AudioContext | undefined;
async function armAudio() {
  try {
    if (!window.AudioContext) return false;
    audio ??= new AudioContext();
    if (audio.state !== "running") await audio.resume();
    return audio.state === "running";
  } catch {
    return false;
  }
}
export async function chime(ready = () => true, played = () => {}) {
  try {
    if (audio?.state !== "running" && !(await armAudio())) return false;
    if (!ready() || !audio) return false;
    const tone = audio.createOscillator(),
      gain = audio.createGain(),
      now = audio.currentTime;
    tone.frequency.value = 660;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    tone.connect(gain).connect(audio.destination);
    tone.start(now);
    tone.stop(now + 0.6);
    played();
    return true;
  } catch {
    return false;
  }
}

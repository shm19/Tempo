import { timeNow } from "./clock";
import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { habitCount, habitDue, journalFor, type Props } from "./model";
const dismissedKey = "tempo-dismissed";
function readDismissed(): string[] {
  try {
    const saved: unknown = JSON.parse(
      sessionStorage.getItem(dismissedKey) || "[]",
    );
    return Array.isArray(saved) ? saved.map(String) : [];
  } catch {
    return [];
  }
}
export function Reminder({
  items,
  today,
  edit,
  go,
}: Props & { go?: (page: string) => void }) {
  const [, tick] = useState(0);
  const clock = timeNow();
  const [dismissed, hide] = useState(readDismissed);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15000);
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
      habitCount(x, today) < (x.data.goal || 1) &&
      !dismissed.includes(x.id + "/" + today + "/" + x.data.habitReminder),
  );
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
  if (!alert && !journalDue) return null;
  return (
    <div className="flex reminder" role="status">
      <Bell />
      <button
        className="grow"
        onClick={() =>
          !task && habit && go
            ? go("Habits")
            : edit(alert || journalFor(items, today))
        }
      >
        {task
          ? task.data.reminder?.slice(-5) + " · " + task.title
          : habit
            ? habit.data.habitReminder + " · " + habit.title + " · Check in"
            : "How was your day? Write a journal entry."}
      </button>
      <button
        aria-label="Dismiss reminder"
        onClick={() => {
          const next = [...dismissed, key];
          sessionStorage.setItem(dismissedKey, JSON.stringify(next));
          hide(next);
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

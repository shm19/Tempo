import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { newJournal, timeNow, type Props } from "./model";
export function Reminder({ items, today, edit }: Props) {
  const [clock, update] = useState(timeNow);
  const [dismissed, hide] = useState<string[]>([]);
  useEffect(() => {
    const t = setInterval(() => update(timeNow()), 15000);
    return () => clearInterval(t);
  }, []);
  const at = items.find((x) => x.kind === "settings")?.data.reminder ?? "22:00";
  const task = items.find(
    (x) =>
      x.kind === "task" &&
      !x.data.done &&
      x.data.reminder &&
      x.data.reminder.startsWith(today + "T") &&
      x.data.reminder <= today + "T" + clock &&
      !dismissed.includes(x.id + "/" + x.data.reminder),
  );
  const key = task ? task.id + "/" + task.data.reminder : today + "/" + at;
  if (
    !task &&
    (!at ||
      at > clock ||
      dismissed.includes(key) ||
      items.some((x) => x.kind === "journal" && x.date === today))
  )
    return null;
  return (
    <div className="flex reminder" role="status">
      <Bell />
      <button className="grow" onClick={() => edit(task || newJournal(today))}>
        {task
          ? task.data.reminder?.slice(-5) + " · " + task.title
          : "How was your day? Write a journal entry."}
      </button>
      <button
        aria-label="Dismiss reminder"
        onClick={() => hide([...dismissed, key])}
      >
        <X />
      </button>
    </div>
  );
}

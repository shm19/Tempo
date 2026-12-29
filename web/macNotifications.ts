import { wall, zoneOf } from "./clock";
import { useCallback, useEffect, useRef } from "react";
import { habitCount, habitDue, shift, type Item } from "./model";

export type Notice = {
  id: string;
  at: string;
  title: string;
  body: string;
  zone?: string;
};
type Message = { reminders: Notice[] } | { test: true };
type Bridge = { postMessage: (message: Message) => void };

const bridge = () =>
  (
    window as Window & {
      webkit?: { messageHandlers?: { tempoNotify?: Bridge } };
    }
  ).webkit?.messageHandlers?.tempoNotify;

const daysAhead = 14;
const limit = 60;

export function upcomingNotices(
  items: Item[],
  today: string,
  now: string,
): Notice[] {
  const notices: Notice[] = [];
  const days = Array.from({ length: daysAhead }, (_, i) => shift(today, i));
  const last = days[daysAhead - 1] + "T23:59";
  const journalAt =
    items.find((x) => x.kind === "settings")?.data.reminder ?? "22:00";
  for (const x of items) {
    if (x.kind === "task" && !x.data.done && x.data.reminder)
      notices.push({
        id: "task-" + x.id,
        at: x.data.reminder,
        title: x.title,
        body: "Task reminder",
      });
    if (x.kind === "habit" && x.data.habitReminder)
      for (const day of days)
        if (habitDue(x, day) && habitCount(x, day) < (x.data.goal || 1))
          notices.push({
            id: "habit-" + x.id,
            at: day + "T" + x.data.habitReminder,
            title: x.title,
            body: "Habit check-in",
          });
  }
  if (journalAt)
    for (const day of days)
      if (!items.some((x) => x.kind === "journal" && x.date === day))
        notices.push({
          id: "journal",
          at: day + "T" + journalAt,
          title: "How was your day?",
          body: "Write a journal entry",
        });
  return notices
    .filter((n) => n.at >= now && n.at <= last)
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(0, limit);
}

export const hasMacNotifications = () => !!bridge();
export const testMacNotification = () => bridge()?.postMessage({ test: true });

export function useReminderPost() {
  const sent = useRef("");
  return useCallback((items: Item[], today: string) => {
    const zone = zoneOf(items);
    const now = today + "T" + wall(new Date(Date.now()), zone).time;
    const reminders = upcomingNotices(items, today, now).map((n) =>
      zone ? { ...n, zone } : n,
    );
    const next = JSON.stringify(reminders);
    if (next === sent.current) return;
    sent.current = next;
    bridge()?.postMessage({ reminders });
  }, []);
}

export function useMacNotifications(
  items: Item[],
  today: string,
  ready: boolean,
  post: (items: Item[], today: string) => void,
  open: (id: string) => void,
) {
  const latest = useRef(open);
  latest.current = open;
  useEffect(() => {
    if (hasMacNotifications() && ready) post(items, today);
  }, [items, today, ready, post]);
  useEffect(() => {
    const listen = (e: Event) =>
      latest.current(String((e as CustomEvent<unknown>).detail));
    window.addEventListener("tempo-open", listen);
    return () => window.removeEventListener("tempo-open", listen);
  }, []);
}

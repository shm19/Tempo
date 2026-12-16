import { parse } from "chrono-node";
import { dayKey, taskDraft } from "./model";
function duration(n: string, u: string) {
  return Number(n) * (u.startsWith("h") ? 60 : 1);
}
const hm = (x: Date) => x.toTimeString().slice(0, 5);
export function recognize(
  raw: string,
  list: string,
  now = new Date(),
  defaultDate = dayKey(now),
) {
  const task = taskDraft(raw.trim(), defaultDate || dayKey(now), list);
  let text = raw,
    lead: number | undefined;
  const data = task.data;
  const relative =
    /\bremind(?: me)?\s+(\d+)\s*(hours?|hrs?|h|minutes?|mins?|m)\s+(?:before|early)\b/i;
  const offset = relative.exec(text);
  if (offset) {
    lead = duration(offset[1], offset[2].toLowerCase());
    text = text.replace(relative, " ");
  }
  const estimate =
    /(?:\b(?:for|est(?:imate)?\.?)\s+|~)(\d+)\s*(hours?|hrs?|h|minutes?|mins?|m)\b(?:\s+(\d+)\s*(?:minutes?|mins?|m)\b)?/i;
  const match = estimate.exec(text);
  if (match) {
    const value =
      duration(match[1], match[2].toLowerCase()) + Number(match[3] || 0);
    if (value >= 1 && value <= 1440) {
      data.minutes = value;
      text = text.replace(estimate, " ");
    }
  }
  const dates = parse(text, now, { forwardDate: true }).filter(
    (x) => !/^\d{1,4}$/.test(x.text),
  );
  let scheduled = false;
  const spans: [number, number][] = [];
  for (const result of dates) {
    const prefix =
      text
        .slice(0, result.index)
        .match(
          /\b(due(?: on)?|by|remind(?: me)?(?: at| on| in)?|on|at)\s*$/i,
        )?.[0] || "";
    const date = result.start.date(),
      timed = result.start.isCertain("hour");
    if (/^due|^by/i.test(prefix)) {
      if (timed || data.due) continue;
      data.due = dayKey(date);
    } else if (/^remind/i.test(prefix)) {
      if (!timed || data.reminder) continue;
      data.reminder =
        (result.start.isCertain("day") || result.start.isCertain("weekday")
          ? dayKey(date)
          : task.date) +
        "T" +
        hm(date);
    } else {
      if (scheduled || result.end) continue;
      scheduled = true;
      if (
        defaultDate <= dayKey(now) ||
        !timed ||
        result.start.isCertain("day") ||
        result.start.isCertain("weekday") ||
        /\b(in|ago)\b/i.test(result.text)
      )
        task.date = dayKey(date);
      if (timed) data.time = hm(date);
    }
    spans.push([
      result.index - prefix.length,
      result.index + result.text.length,
    ]);
  }
  for (const [a, b] of spans.reverse())
    text = text.slice(0, a) + " " + text.slice(b);
  if (lead !== undefined && offset) {
    if (data.time && !data.reminder) {
      const d = new Date(
        new Date(task.date + "T" + data.time).getTime() - lead * 60000,
      );
      if (Number.isFinite(d.getTime())) {
        data.reminder = dayKey(d) + "T" + hm(d);
        data.lead = lead;
      } else text += " " + offset[0];
    } else text += " " + offset[0];
  }
  task.title =
    text
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[,;]+$/, "") || raw.trim();
  if (!defaultDate && !scheduled && !data.reminder && !data.due) task.date = "";
  return task;
}

import { wallNow } from "./clock";
import { parse, type ParsedResult } from "chrono-node";
import { dayKey, shift, taskDraft } from "./model";
import {
  jalaliMonthLength,
  toGregorian,
  toJalali,
  type CalendarSystem,
} from "./calendar";
const spellings = [
  ["farvardin", "farvardeen"],
  ["ordibehesht", "ordibehest", "ordibahesht"],
  ["khordad", "khordaad", "xordad"],
  ["tir", "teer"],
  ["mordad", "mordaad", "amordad"],
  ["shahrivar", "shahriwar"],
  ["mehr"],
  ["aban", "abaan"],
  ["azar", "azer"],
  ["dey", "dei"],
  ["bahman"],
  ["esfand", "esfend", "espand", "esfahnd"],
];
const monthWord = spellings.flat().join("|");
const shamsiDate = new RegExp(
  "\\b(?:(\\d{1,2})\\s+(" +
    monthWord +
    ")|(" +
    monthWord +
    ")\\s+(\\d{1,2}))(?!\\d|\\s*(?:am|pm|:|h\\b|o'?clock)|\\s+(?!1[34]\\d\\d)\\d{4})(?:\\s+(1[34]\\d\\d)(?!\\d))?\\b",
  "gi",
);
const pad = (n: number) => String(n).padStart(2, "0");
function shamsiDates(text: string, now: Date) {
  const today = toJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const todayKey = dayKey(now);
  return text.replace(shamsiDate, (all, d1, m1, m2, d2, year) => {
    const word = String(m1 ?? m2).toLowerCase();
    const month = spellings.findIndex((names) => names.includes(word)) + 1;
    const day = Number(d1 ?? d2);
    const place = (y: number) => {
      if (day < 1 || day > jalaliMonthLength(y, month)) return;
      const g = toGregorian(y, month, day);
      return g.y + "-" + pad(g.m) + "-" + pad(g.d);
    };
    if (year) return place(Number(year)) ?? all;
    for (let y = today.y; y <= today.y + 4; y++) {
      const found = place(y);
      if (found && found >= todayKey) return found;
    }
    return all;
  });
}
const bareMonth =
  /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?$/i;
const wordlikeDay = /^(?:sun|sat|wed)\.?$/i;
const datePrefix =
  /\b(?:on|in|by|due|before|until|till|from|next|this|last|every|remind(?: me)?)\s*$/i;
const phraseEnd =
  /^\s*(?:$|[,.;:!?)~\d]|[-–—]\s|(?:at|by|due|remind)\b|for\s+\d)/i;
function isOrdinaryWord({ text: word, index }: ParsedResult, text: string) {
  const before = text.slice(0, index);
  if (datePrefix.test(before)) return false;
  if (bareMonth.test(word)) return true;
  return (
    wordlikeDay.test(word) &&
    (/\b(?:the|a|my)\s*$/i.test(before) ||
      !phraseEnd.test(text.slice(index + word.length)))
  );
}
function startOf(
  { start, text: words, index }: ParsedResult,
  raw: string,
  now: Date,
) {
  const date = start.date();
  const hour = start.get("hour") ?? 0;
  const written = raw.slice(Math.max(0, index - 3), index + words.length);
  if (
    !start.isCertain("hour") ||
    start.isCertain("meridiem") ||
    /morning|night/i.test(written) ||
    !new RegExp("\\bat\\s+" + hour + "(?!\\d)", "i").test(written) ||
    hour < 1 ||
    hour > 5
  )
    return date;
  date.setHours(hour + 12);
  if (
    !(["day", "weekday", "month", "year"] as const).some((part) =>
      start.isCertain(part),
    )
  ) {
    const earlier = new Date(shift(dayKey(date), -1) + "T" + hm(date));
    if (earlier >= now) return earlier;
  }
  return date;
}
function duration(n: string, u: string) {
  return Number(n) * (u.startsWith("h") ? 60 : 1);
}
const hm = (x: Date) => x.toTimeString().slice(0, 5);
export function recognize(
  raw: string,
  list: string,
  now = wallNow(),
  defaultDate = dayKey(now),
  system: CalendarSystem = "gregorian",
  keepDate = false,
) {
  const task = taskDraft(raw.trim(), defaultDate || dayKey(now), list);
  let text = system === "shamsi" ? shamsiDates(raw, now) : raw,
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
    (x) => !/^\d{1,4}$/.test(x.text) && !isOrdinaryWord(x, text),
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
    const date = startOf(result, text, now),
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
        !keepDate &&
        (defaultDate <= dayKey(now) ||
          !timed ||
          result.start.isCertain("day") ||
          result.start.isCertain("weekday") ||
          /\b(in|ago)\b/i.test(result.text))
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
  if (keepDate && !defaultDate) {
    task.date = "";
    delete data.time;
    if (data.lead !== undefined) {
      delete data.lead;
      delete data.reminder;
    }
  } else if (!defaultDate && !scheduled && !data.reminder && !data.due)
    task.date = "";
  return task;
}

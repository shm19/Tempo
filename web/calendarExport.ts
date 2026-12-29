import { instantOf, zoneOf } from "./clock";
import type { Item } from "./model";

function fold(line: string) {
  const encoder = new TextEncoder();
  let count = 0,
    result = "";
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (count + size > 75) {
      result += "\r\n ";
      count = 1;
    }
    result += char;
    count += size;
  }
  return result;
}

function escapeTitle(title: string) {
  return title
    .replace(/[\\;,]/g, "\\$&")
    .replace(/\r\n?|\n/g, "\\n")
    .replace(/[\x00-\x1f\x7f]/g, " ");
}

const utc = (at: Date) =>
  at.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

export function calendarFile(
  items: Item[],
  calendarId: string,
  now = new Date(),
) {
  if (!/^[0-9a-f]{32}$/.test(calendarId))
    throw new Error("Refresh your workspace");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Tempo//Scheduled Tasks//EN",
    "CALSCALE:GREGORIAN",
  ];
  const stamp = utc(now);
  const zone = zoneOf(items);
  const seen = new Set<number>();
  for (const item of items) {
    if (
      item.kind !== "task" ||
      item.data.done ||
      !item.date ||
      seen.has(item.id)
    )
      continue;
    seen.add(item.id);
    const date = item.date.replaceAll("-", "");
    const { time, minutes } = item.data;
    lines.push(
      "BEGIN:VEVENT",
      "UID:task-" + item.id + "@" + calendarId + ".tempo.local",
      "SEQUENCE:" + (item.version ?? 1),
      "DTSTAMP:" + stamp,
      time
        ? "DTSTART:" +
            (zone
              ? utc(instantOf(item.date, time, zone))
              : date + "T" + time.replace(":", "") + "00")
        : "DTSTART;VALUE=DATE:" + date,
    );
    if (time && minutes) lines.push("DURATION:PT" + minutes + "M");
    lines.push(
      "SUMMARY:" + escapeTitle(item.title),
      "CLASS:PRIVATE",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR", "");
  return lines.map(fold).join("\r\n");
}
export function downloadCalendar(items: Item[], calendarId: string) {
  const link = document.createElement("a");
  const file = new Blob([calendarFile(items, calendarId)], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(file);
  link.href = url;
  link.download = "Tempo.ics";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

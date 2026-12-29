import { it, expect } from "vitest";
import { calendarFile } from "./calendarExport";
import { taskDraft, type Item } from "./model";
const item = { ...taskDraft("One", "2026-03-29", "Work"), id: 12, version: 3 };
it("keeps a floating wall time at daylight saving changes and excludes private extras", () => {
  const timed = {
    ...item,
    data: { time: "09:30", minutes: 45, body: "private", media: [123] },
  };
  const file = calendarFile(
    [
      timed,
      timed,
      { ...item, id: 2, data: { done: true } },
      { ...item, id: 3, date: "" },
      { ...item, id: 4, kind: "journal" },
    ],
    "a".repeat(32),
    new Date("2026-03-28T23:30:00-04:00"),
  );
  expect(file).toContain("DTSTAMP:20260329T033000Z");
  expect(file).toContain("DTSTART:20260329T093000\r\nDURATION:PT45M");
  expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  expect(file).not.toContain("private");
  expect(file).toContain(
    "UID:task-12@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.tempo.local\r\nSEQUENCE:3",
  );
});
it("folds UTF-8 titles, escapes injected lines and keeps all-day dates", () => {
  const file = calendarFile(
    [{ ...item, title: "🎸".repeat(35) + ",;\\\r\nBEGIN:VEVENT" }],
    "a".repeat(32),
  );
  expect(file).toContain("DTSTART;VALUE=DATE:20260329");
  for (const line of file.split("\r\n"))
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(file.replaceAll("\r\n ", "")).toContain(
    "🎸".repeat(35) + "\\,\\;\\\\\\nBEGIN:VEVENT",
  );
  expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
});

it("writes the exact instant when a time zone is chosen", () => {
  const items = [
    { kind: "settings", data: { timeZone: "Asia/Tehran" } },
    {
      id: 1,
      kind: "task",
      date: "2026-12-30",
      title: "Call",
      data: { time: "09:00" },
    },
  ] as Item[];
  expect(calendarFile(items, "a".repeat(32))).toContain(
    "DTSTART:20261230T053000Z",
  );
});

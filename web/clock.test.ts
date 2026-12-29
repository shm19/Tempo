import { afterEach, expect, it } from "vitest";
import {
  instantOf,
  setClockZone,
  timeNow,
  todayKey,
  wall,
  wallNow,
  zoneOf,
  zoneOptions,
} from "./clock";
import { dayKey, type Item } from "./model";

afterEach(() => setClockZone(""));

it("reads an instant in a chosen zone, with midnight as 00", () => {
  const at = new Date("2026-12-29T20:30:00Z");
  expect(wall(at, "Asia/Tehran")).toEqual({
    date: "2026-12-30",
    time: "00:00",
  });
  expect(wall(at, "Pacific/Pago_Pago")).toEqual({
    date: "2026-12-29",
    time: "09:30",
  });
});

it("follows the Mac without a choice and the chosen zone with one", () => {
  expect(todayKey()).toBe(dayKey(new Date()));
  setClockZone("Pacific/Kiritimati");
  const ahead = todayKey();
  expect(dayKey(wallNow())).toBe(ahead);
  expect(wallNow().toTimeString().slice(0, 5)).toBe(timeNow());
  setClockZone("Pacific/Pago_Pago");
  expect(todayKey() < ahead).toBe(true);
});

it("turns a wall time back into its instant across a clock change", () => {
  expect(instantOf("2026-12-30", "09:00", "Asia/Tehran").toISOString()).toBe(
    "2026-12-30T05:30:00.000Z",
  );
  expect(instantOf("2026-03-29", "03:30", "Europe/Berlin").toISOString()).toBe(
    "2026-03-29T01:30:00.000Z",
  );
});

it("ignores an unknown zone and lists cities first", () => {
  const settings = (timeZone: string) =>
    [{ kind: "settings", data: { timeZone } }] as Item[];
  expect(zoneOf(settings("Mars/Base"))).toBe("");
  expect(zoneOf(settings("Asia/Tehran"))).toBe("Asia/Tehran");
  const options = zoneOptions("Asia/Tehran");
  expect(options[0].value).toBe("");
  expect(options.find((o) => o.value === "Asia/Tehran")?.label).toBe(
    "Tehran · Asia",
  );
});

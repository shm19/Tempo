import { describe, expect, it } from "vitest";
import {
  gregorianCalendar as g,
  jalaliLeap,
  shamsiCalendar as s,
  shamsiMonths,
  toGregorian,
  toJalali,
} from "./calendar";

describe("conversion", () => {
  it("maps known dates", () => {
    expect(toJalali(2026, 12, 17)).toEqual({ y: 1405, m: 9, d: 26 });
    expect(toJalali(2026, 3, 21)).toEqual({ y: 1405, m: 1, d: 1 });
    expect(toJalali(2026, 3, 20)).toEqual({ y: 1404, m: 12, d: 29 });
    expect(toJalali(2025, 3, 21)).toEqual({ y: 1404, m: 1, d: 1 });
    expect(toJalali(2025, 3, 20)).toEqual({ y: 1403, m: 12, d: 30 });
    expect(toJalali(2024, 3, 20)).toEqual({ y: 1403, m: 1, d: 1 });
    expect(toGregorian(1403, 12, 30)).toEqual({ y: 2025, m: 3, d: 20 });
  });
  it("knows leap years", () => {
    expect(jalaliLeap(1403)).toBe(true);
    expect(jalaliLeap(1404)).toBe(false);
    expect(jalaliLeap(1408)).toBe(true);
  });
  it("round trips sampled days and Nowruz boundaries from 1900 to 2100 and matches Intl", () => {
    const intl = new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      timeZone: "UTC",
    });
    const stamps = new Set<number>();
    for (let t = Date.UTC(1900, 0, 1); t < Date.UTC(2100, 0, 1); t += 7 * 864e5)
      stamps.add(t);
    for (let y = 1900; y < 2100; y++)
      for (const [m, d] of [
        [1, 1],
        [3, 19],
        [3, 20],
        [3, 21],
        [3, 22],
        [12, 31],
      ])
        stamps.add(Date.UTC(y, m - 1, d));
    for (const t of stamps) {
      const date = new Date(t);
      const g = [
        date.getUTCFullYear(),
        date.getUTCMonth() + 1,
        date.getUTCDate(),
      ] as const;
      const j = toJalali(...g);
      expect(toGregorian(j.y, j.m, j.d)).toEqual({ y: g[0], m: g[1], d: g[2] });
      const p = Object.fromEntries(
        intl.formatToParts(date).map((x) => [x.type, Number(x.value)]),
      );
      expect([j.y, j.m, j.d]).toEqual([
        p.relatedYear ?? p.year,
        p.month,
        p.day,
      ]);
    }
  });
});

describe("shamsi calendar", () => {
  it("uses standard month names", () => {
    expect(shamsiMonths).toHaveLength(12);
    expect(shamsiMonths[8]).toBe("Azar");
  });
  it("formats days with English letters", () => {
    const full = { month: "short", day: "numeric", year: "numeric" } as const;
    expect(s.formatDay("2026-12-17", full)).toBe("Azar 26, 1405");
    expect(s.formatDay("2026-12-17")).toBe("Thu, Azar 26");
    expect(s.longDate("2026-12-23")).toBe("Wednesday, Dey 2, 1405");
    expect(s.monthLabel("1405-09")).toBe("Azar 1405");
    expect(s.formatDay("2026-12-17", { month: "short" })).toBe("Azar");
    expect(g.formatDay("2026-12-17", full)).toBe("Dec 17, 2026");
    expect(g.monthLabel("2026-12")).toBe("December 2026");
  });
  it("finds month boundaries including the Esfand leap day", () => {
    expect(s.monthKey("2026-12-17")).toBe("1405-09");
    expect(s.monthStart("1405-09")).toBe("2026-11-22");
    expect(s.monthEnd("1405-09")).toBe("2026-12-21");
    expect(s.monthDays("1403-12")).toBe(30);
    expect(s.monthEnd("1403-12")).toBe("2025-03-20");
    expect(s.monthDays("1404-12")).toBe(29);
    expect(s.monthEnd("1404-12")).toBe("2026-03-20");
    expect(s.monthStart("1405-01")).toBe("2026-03-21");
    expect(s.monthDays("1405-01")).toBe(31);
    expect(s.monthDays("1405-07")).toBe(30);
    expect(s.dayOfMonth("2026-12-17")).toBe(26);
    expect(s.shiftMonth("1405-01", -1)).toBe("1404-12");
    expect(s.shiftMonth("1404-12", 1)).toBe("1405-01");
  });
  it("starts weeks on Saturday", () => {
    expect(s.weekdayOf("2026-12-19")).toBe(6);
    expect(s.weekOffset("2026-12-19")).toBe(0);
    expect(s.weekOffset("2026-12-18")).toBe(6);
    expect(s.weekdayLabels()[0]).toBe("Sat");
    expect(s.weekdayIndexes()).toEqual([6, 0, 1, 2, 3, 4, 5]);
    expect(g.weekdayLabels()[0]).toBe("Mon");
    expect(g.weekdayLabels(0)[0]).toBe("Sun");
    expect(g.weekdayIndexes()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(g.weekOffset("2026-12-14")).toBe(0);
  });
  it("keeps Gregorian month keys", () => {
    expect(g.monthKey("2026-12-17")).toBe("2026-12");
    expect(g.monthStart("2026-02")).toBe("2026-02-01");
    expect(g.monthEnd("2028-02")).toBe("2028-02-29");
    expect(g.shiftMonth("2026-01", -1)).toBe("2025-12");
  });
  it("matches the platform weekday", () => {
    for (const d of ["2026-12-17", "2000-01-01", "1999-12-31"])
      expect(g.weekdayOf(d)).toBe(new Date(d + "T12:00:00Z").getUTCDay());
  });
});

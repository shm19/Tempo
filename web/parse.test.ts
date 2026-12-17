import { expect, it } from "vitest";
import { recognize } from "./parse";
import { toGregorian } from "./calendar";
const read = (s: string) => recognize(s, "Work", new Date(2026, 11, 14, 10, 0));
it("separates the schedule, estimate, deadline and reminder", () => {
  expect(
    read("Plan QA tomorrow at 3pm for 45m due Friday remind me 10m before"),
  ).toMatchObject({
    title: "Plan QA",
    date: "2026-12-15",
    data: {
      minutes: 45,
      time: "15:00",
      due: "2026-12-18",
      reminder: "2026-12-15T14:50",
    },
  });
});
it("preserves literal numbers and unrecognized phrases", () => {
  expect(read("Read 1984 and write C2M setup").title).toBe(
    "Read 1984 and write C2M setup",
  );
  expect(read("Work for 1h 30m").data.minutes).toBe(90);
  expect(read("Call tomorrow at 00:10 remind 20m before").data.reminder).toBe(
    "2026-12-14T23:50",
  );
  expect(read("Cook remind me tomorrow at 9am").data.reminder).toBe(
    "2026-12-15T09:00",
  );
});
it("respects explicit dates and keeps deadlines separate from defaults", () => {
  const parse = (s: string, d = "2026-12-21") =>
    recognize(s, "Work", new Date(2026, 11, 14, 10), d);
  expect(parse("Read today at noon").date).toBe("2026-12-14");
  expect(parse("Read at 3pm").date).toBe("2026-12-21");
  expect(parse("Read due Friday")).toMatchObject({
    date: "2026-12-21",
    data: { due: "2026-12-18" },
  });
  expect(parse("Read", "").date).toBe("");
  expect(parse("Read tomorrow", "").date).toBe("2026-12-15");
});
it("rolls past times forward when the default isn't a future date", () => {
  for (const d of ["", "2026-12-14"]) {
    expect(
      recognize(
        "Call at 8am remind me 10m before",
        "Work",
        new Date(2026, 11, 14, 20),
        d,
      ),
    ).toMatchObject({
      date: "2026-12-15",
      data: { time: "08:00", reminder: "2026-12-15T07:50" },
    });
  }
});

const jday = (y: number, m: number, d: number) => {
  const g = toGregorian(y, m, d);
  return [g.y, g.m, g.d].map((n) => String(n).padStart(2, "0")).join("-");
};
const shamsi = (s: string) =>
  recognize(s, "Work", new Date(2026, 11, 14, 10, 0), "2026-12-14", "shamsi");
it("reads Shamsi month names with a day, in either order, and an optional year", () => {
  expect(shamsi("pay rent 1 Dey")).toMatchObject({
    title: "pay rent",
    date: jday(1405, 10, 1),
  });
  expect(shamsi("Dey 5").date).toBe(jday(1405, 10, 5));
  expect(shamsi("Azar 30 1405").date).toBe(jday(1405, 9, 30));
  expect(shamsi("call 30 Esfand 1403").date).toBe(jday(1403, 12, 30));
  expect(shamsi("Farvardin 1 1406").date).toBe(jday(1406, 1, 1));
});
it("moves a past Shamsi date to next year and accepts common spellings in any case", () => {
  expect(shamsi("Azar 5").date).toBe(jday(1406, 9, 5));
  expect(shamsi("visit 3 ORDIBEHEST").date).toBe(jday(1406, 2, 3));
  expect(shamsi("visit 3 ordibehesht").date).toBe(jday(1406, 2, 3));
  expect(shamsi("gift shahriwar 9").date).toBe(jday(1406, 6, 9));
  expect(shamsi("gift Espand 12").date).toBe(jday(1405, 12, 12));
});
it("leaves impossible Shamsi dates and plain words alone", () => {
  const bad = shamsi("trip 30 Esfand 1404");
  expect(bad.title).toBe("trip 30 Esfand 1404");
  expect(bad.date).toBe("2026-12-14");
  expect(shamsi("Mehr 31 1405").title).toBe("Mehr 31 1405");
  expect(shamsi("buy a tir").title).toBe("buy a tir");
  expect(shamsi("Read 1984").title).toBe("Read 1984");
});
it("keeps due, time and estimate working next to a Shamsi date", () => {
  expect(shamsi("report due Mehr 10 1406")).toMatchObject({
    title: "report",
    data: { due: jday(1406, 7, 10) },
  });
  expect(shamsi("Dey 5 at 9am for 30m")).toMatchObject({
    date: jday(1405, 10, 5),
    data: { time: "09:00", minutes: 30 },
  });
});
it("does not read Shamsi names in Gregorian mode", () => {
  const plain = read("pay rent 1 Dey");
  expect(plain.title).toBe("pay rent 1 Dey");
  expect(plain.date).toBe("2026-12-14");
});
it("does not read month names followed by a time as Shamsi dates", () => {
  expect(shamsi("lunch with Bahman 2 pm").title).toContain("Bahman");
  expect(shamsi("call Azar 10 am").title).toContain("Azar");
  expect(shamsi("Mehr 3:30").title).toContain("Mehr");
  expect(shamsi("Mehr 3:30").date).not.toBe(jday(1405, 7, 3));
  expect(shamsi("Azar 10 am").date).not.toBe(jday(1405, 9, 10));
});
it("only treats 13xx and 14xx years as Shamsi", () => {
  expect(shamsi("Dey 5 2027").date).not.toBe(jday(1405, 10, 5));
  expect(shamsi("5 Dey 2027").title).toContain("Dey");
  expect(shamsi("Dey 5 1406").date).toBe(jday(1406, 10, 5));
});
it("drops the shahriyar spelling", () => {
  expect(shamsi("visit Shahriyar 3").title).toContain("Shahriyar");
});

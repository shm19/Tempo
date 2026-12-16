import { expect, it } from "vitest";
import { recognize } from "./parse";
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

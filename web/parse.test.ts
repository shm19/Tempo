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

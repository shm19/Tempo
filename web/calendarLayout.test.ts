import { expect, it } from "vitest";
import { dragEdge, packDay, snapMinute } from "./calendarLayout";
import type { Item } from "./model";

const task = (id: number, time: string, minutes?: number): Item => ({
  id,
  kind: "task",
  date: "2026-12-14",
  title: "Task " + id,
  data: { time, minutes },
});
it("pulls a moved time to the nearest quarter hour and leaves a still one", () => {
  expect(snapMinute(605, -4, 0, 1425)).toBe(600);
  expect(snapMinute(605, 9, 0, 1425)).toBe(615);
  expect(snapMinute(605, 1, 0, 1425)).toBe(605);
  expect(snapMinute(1435, 0, 480, 1425)).toBe(1435);
  expect(snapMinute(1300, 400, 480, 1305)).toBe(1305);
});
it("resizes to quarter hours and never past the other edge", () => {
  const event = task(1, "10:05", 50);
  expect(dragEdge(event, "end", 12)?.data.minutes).toBe(55);
  expect(dragEdge(event, "end", -300)?.data.minutes).toBe(10);
  expect(dragEdge(event, "start", 300)?.data).toMatchObject({
    time: "10:45",
    minutes: 10,
  });
  expect(dragEdge(event, "end", 1)).toBeUndefined();
});
it("gives back-to-back tasks in one hour the full width", () => {
  const lanes = packDay([task(1, "10:00", 30), task(2, "10:30", 30)], 20);
  expect([...lanes.values()].map((x) => x.columns)).toEqual([1, 1]);
});

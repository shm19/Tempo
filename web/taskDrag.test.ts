import { it, expect } from "vitest";
import { manualOrder, insertTask } from "./taskDrag";
import { taskDraft, type Item } from "./model";
const make = (id: number, list = "Work"): Item => ({
  ...taskDraft("Task " + id, "2026-12-16", list),
  id,
  version: 4,
});
it("inserts on either side of an adjacent row after a reload without rewriting peers", () => {
  const rows = [make(1), make(2), make(3)];
  const before = insertTask(rows, rows[2], rows[0], false);
  const sorted = [rows[0], rows[1], JSON.parse(JSON.stringify(before))].sort(
    manualOrder,
  );
  expect(sorted.map((x) => x.id)).toEqual([3, 1, 2]);
  const after = insertTask(sorted, before, rows[0], true);
  expect([rows[0], rows[1], after].sort(manualOrder).map((x) => x.id)).toEqual([
    1, 3, 2,
  ]);
  expect(rows[0].data.position).toBeUndefined();
});
it("moves a pinned task into another list without losing its data", () => {
  const t = make(5),
    target = make(2, "Career");
  t.data = { ...t.data, pinned: true, priority: 3, time: "17:20", minutes: 50 };
  const moved = insertTask([t, target], t, target, true);
  expect(moved).toMatchObject({
    ...t,
    data: { ...t.data, pinned: false, list: "Career" },
  });
  expect(manualOrder(moved, target)).toBeGreaterThan(0);
});
it("keeps dense moves between the same neighbors ordered", () => {
  const a = make(1);
  let b = make(2);
  for (let id = 3; id < 103; id++) {
    const next = insertTask([a, b], make(id), a, true);
    expect(manualOrder(a, next)).toBeLessThan(0);
    expect(manualOrder(next, b)).toBeLessThan(0);
    b = next;
  }
  expect(b.data.position!.length).toBeLessThan(100);
});
it("reorders a group of mixed lists without changing list or pin", () => {
  const work = make(1),
    hobby = make(2, "Hobbies"),
    pinned = make(3, "Career");
  pinned.data = { ...pinned.data, pinned: true };
  const all = [work, hobby, pinned];
  const moved = insertTask(all, work, hobby, true, all);
  expect(moved.data).toMatchObject({ list: "Work" });
  expect(moved.data.pinned).toBeFalsy();
  expect([moved, hobby, pinned].sort(manualOrder).map((x) => x.id)).toEqual([
    2, 1, 3,
  ]);
  expect(insertTask(all, work, pinned, true, all).data.pinned).toBeFalsy();
  expect(insertTask(all, pinned, work, false, all).data).toMatchObject({
    list: "Career",
    pinned: true,
  });
});

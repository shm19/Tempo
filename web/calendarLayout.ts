import { reschedule, type Item } from "./model";
export function monthRowCapacity(height: number) {
  const weekdayHeader = 28,
    cellPadding = 4,
    divider = 1,
    dateHeight = 24;
  const eventHeight = 20,
    gap = 4;
  const cellHeight = Math.floor((height - weekdayHeader) / 6);
  const available = cellHeight - 2 * cellPadding - divider - dateHeight;
  return Math.max(0, Math.floor(available / (eventHeight + gap)));
}

export function minuteOf(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}
export function clockAt(totalMinutes: number) {
  const n = ((totalMinutes % 1440) + 1440) % 1440;
  return (
    String(Math.floor(n / 60)).padStart(2, "0") +
    ":" +
    String(n % 60).padStart(2, "0")
  );
}
export const startOf = (item: Item) => minuteOf(item.data.time || "00:00");
export const spanOf = (item: Item) => item.data.minutes ?? 30;
export const step = 15;
export function snapMinute(
  from: number,
  moved: number,
  low: number,
  high: number,
) {
  const target = from + moved;
  const mark = Math.max(low, Math.min(high, step * Math.round(target / step)));
  return Math.abs(moved) <= Math.abs(target - mark) ? from : mark;
}
export type Edge = "start" | "end";
export function dragEdge(item: Item, edge: Edge, moved: number) {
  const start = startOf(item),
    end = start + spanOf(item);
  const from = edge === "start" ? start : end;
  const to =
    edge === "start"
      ? snapMinute(start, moved, 0, step * (Math.ceil(end / step) - 1))
      : snapMinute(
          end,
          moved,
          step * (Math.floor(start / step) + 1),
          step * Math.floor((start + 1440) / step),
        );
  return to === from ? undefined : resizeTask(item, edge, to - from);
}
export function resizeTask(item: Item, edge: Edge, delta: number) {
  const start = startOf(item),
    end = start + spanOf(item);
  const nextStart =
    edge === "start"
      ? Math.max(0, end - 1440, Math.min(end - 1, start + delta, 1439))
      : start;
  const nextEnd =
    edge === "end"
      ? Math.max(start + 1, Math.min(start + 1440, end + delta))
      : end;
  return reschedule({
    ...item,
    data: {
      ...item.data,
      time: clockAt(nextStart),
      minutes: nextEnd - nextStart,
    },
  });
}
export function packDay(items: Item[], minimum: number) {
  const result = new Map<number, { lane: number; columns: number }>();
  let lanes: number[] = [],
    group: number[] = [];
  for (const item of [...items].sort((a, b) => startOf(a) - startOf(b))) {
    const start = startOf(item);
    if (lanes.every((end) => end <= start)) {
      lanes = [];
      group = [];
    }
    let lane = lanes.findIndex((end) => end <= start);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = start + Math.max(minimum, spanOf(item));
    group.push(item.id);
    result.set(item.id, { lane, columns: lanes.length });
    if (lane === lanes.length - 1)
      for (const id of group) result.get(id)!.columns = lanes.length;
  }
  return result;
}

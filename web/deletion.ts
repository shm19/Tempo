import type { Item } from "./model";
import { request } from "./api";

export function deletionMotion(id: number, returning = false) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    return Promise.resolve();
  const rows = document.querySelectorAll<HTMLElement>(
    '[data-record="' + id + '"]',
  );
  return Promise.allSettled(
    Array.from(
      rows,
      (row) =>
        row.animate?.(
          [
            { opacity: 1, scale: 1 },
            { opacity: 0, scale: 0.96 },
          ],
          {
            duration: 180,
            easing: "ease-out",
            direction: returning ? "reverse" : "normal",
          },
        ).finished,
    ),
  );
}
export async function putBack(item: Item) {
  await request("items/" + item.id + "/put-back", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(item),
  });
}
export async function restoreItem(item: Item) {
  await request("items/" + item.id + "/restore?version=" + item.version, {
    method: "POST",
  });
}

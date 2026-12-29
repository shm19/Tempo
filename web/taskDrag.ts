import { afterEdit } from "./model";
import { useState, type DragEvent } from "react";
import type { Item, Props } from "./model";
import type { Controls } from "./TaskActions";

function key(t: Item) {
  const position = t.data.position;
  const id = String(t.id).padStart(16, "0");
  const fallback =
    String(4 - (t.data.priority || 0)) +
    (t.date || "9999-99-99").replaceAll("-", "") +
    (t.data.time || "99:99").replace(":", "");
  return (
    (position && /^[0-9]+$/.test(position) ? position : fallback) + id + "5"
  );
}
export function manualOrder(a: Item, b: Item) {
  const x = key(a),
    y = key(b);
  return x === y ? a.id - b.id : x < y ? -1 : 1;
}
function between(prev?: Item, next?: Item) {
  const a = prev ? key(prev) : "0",
    b = next ? key(next) : "9";
  let prefix = "",
    belowUpper = false;
  for (let i = 0; i <= Math.max(a.length, b.length); i++) {
    const low = Number(a[i] ?? 0),
      high = belowUpper ? 10 : Number(b[i] ?? 0);
    if (high - low > 1) return prefix + Math.floor((low + high) / 2);
    prefix += low;
    if (low < high) belowUpper = true;
  }
  throw Error("Cannot order identical tasks");
}
export function insertTask(
  items: Item[],
  source: Item,
  target: Item,
  after: boolean,
  mixedGroup?: Item[],
): Item {
  const pinned = mixedGroup
    ? source.data.pinned
    : !!target.data.pinned && !target.data.done;
  const list =
    mixedGroup || pinned || target.data.done
      ? source.data.list
      : target.data.list;
  const peers = (mixedGroup ?? items)
    .filter(
      (t) =>
        t.kind === "task" &&
        t.id !== source.id &&
        (mixedGroup ||
          (target.data.done
            ? t.data.done
            : !t.data.done &&
              (pinned
                ? t.data.pinned
                : !t.data.pinned && t.data.list === list))),
    )
    .sort(manualOrder);
  const i = peers.findIndex((t) => t.id === target.id) + (after ? 1 : 0);
  return {
    ...source,
    data: {
      ...source.data,
      list,
      pinned: target.data.done ? source.data.pinned : pinned,
      position: between(peers[i - 1], peers[i]),
    },
  };
}

type Options = Pick<Props, "items" | "put"> &
  Pick<Controls, "activeId" | "help" | "leave">;
export function useTaskDrag({ items, put, activeId, help, leave }: Options) {
  const [drag, set] = useState<Item>();
  const [over, mark] = useState("");
  function clear() {
    set(undefined);
    mark("");
  }
  function save(item: Item, message: string, placed?: () => void) {
    clear();
    const update = (saved?: Item) =>
      void put(
        afterEdit(items.find((t) => t.id === item.id) ?? item, item, saved),
      )
        .then(() => {
          placed?.();
          help(message);
        })
        .catch((e) => help(String(e), true));
    if (item.id === activeId && leave) leave(update);
    else update();
  }
  function listTarget(list: string) {
    const token = "list:" + list;
    return {
      "data-destination": over === token || undefined,
      onDragOver: (e: DragEvent) => {
        if (!drag || drag.data.list === list) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        mark(token);
      },
      onDragLeave: (e: DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) mark("");
      },
      onDrop: (e: DragEvent) => {
        if (!drag || drag.data.list === list) return;
        e.preventDefault();
        save(
          { ...drag, data: { ...drag.data, list, position: undefined } },
          "Moved to " + list,
        );
      },
    };
  }
  function row(t: Item, manual: () => void, mixedGroup?: Item[]) {
    const canDrop =
      drag &&
      drag.id !== t.id &&
      !!drag.data.done === !!t.data.done &&
      (!mixedGroup || mixedGroup.some((x) => x.id === drag.id));
    const suffix = (e: DragEvent) => {
      const rect = e.currentTarget.getBoundingClientRect();
      return e.clientY > rect.top + rect.height / 2 ? "after" : "before";
    };
    return {
      draggable: true,
      "data-dragging": drag?.id === t.id || undefined,
      "data-insert": over.startsWith(t.id + ":")
        ? over.split(":")[1]
        : undefined,
      onDragStart: (e: DragEvent) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", t.title);
        set(t);
      },
      onDragEnd: clear,
      onDragOver: (e: DragEvent) => {
        if (!canDrop) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        mark(t.id + ":" + suffix(e));
      },
      onDragLeave: (e: DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) mark("");
      },
      onDrop: (e: DragEvent) => {
        if (!canDrop) return;
        e.preventDefault();
        place(drag, t, suffix(e) === "after", manual, mixedGroup);
      },
    };
  }
  function place(
    source: Item,
    target: Item,
    after: boolean,
    manual: () => void,
    mixedGroup?: Item[],
  ) {
    const next = insertTask(items, source, target, after, mixedGroup);
    save(
      next,
      next.data.list !== source.data.list
        ? "Moved to " + next.data.list
        : "Task reordered",
      manual,
    );
  }
  return { row, listTarget, place, dragging: !!drag };
}

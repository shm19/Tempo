import { useCallback, useRef, useState } from "react";
import { request } from "./api";
import { putBack, restoreItem } from "./deletion";
import type { Data, Item } from "./model";

export type Change = { before?: Item; after?: Item };
type Entry = { changes: Change[]; at: number };
const limit = 100;
const typing = new Set(["title", "body", "note", "steps", "tags"]);
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
function changedKeys(from: Item, to: Item) {
  const keys = new Set([...Object.keys(from.data), ...Object.keys(to.data)]);
  return ([...keys] as (keyof Data)[]).filter(
    (k) => !same(from.data[k], to.data[k]),
  );
}
const typed = ({ before, after }: Change) =>
  !!before &&
  !!after &&
  before.date === after.date &&
  changedKeys(before, after).every((k) => typing.has(k));
export class ChangedElsewhere extends Error {}
export function reapply(from: Item, to: Item, current: Item): Item {
  const data = { ...current.data };
  for (const key of changedKeys(from, to)) {
    if (!same(current.data[key], from.data[key]))
      throw new ChangedElsewhere(
        "“" + current.title + "” changed since then, so it was left alone.",
      );
    Object.assign(data, { [key]: to.data[key] });
  }
  for (const key of ["title", "date"] as const)
    if (from[key] !== to[key] && current[key] !== from[key])
      throw new ChangedElsewhere(
        "“" + current.title + "” changed since then, so it was left alone.",
      );
  return {
    ...current,
    title: from.title === to.title ? current.title : to.title,
    date: from.date === to.date ? current.date : to.date,
    data,
  };
}
export function useHistory(now: () => Item[]) {
  const undone = useRef<Entry[]>([]);
  const done = useRef<Entry[]>([]);
  const versions = useRef(new Map<number, number>());
  const busy = useRef(false);
  const [, redraw] = useState(0);
  const update = useCallback(() => redraw((n) => n + 1), []);
  const record = useCallback(
    (changes: Change[]) => {
      const kept = changes.filter(
        (c) => (c.before ?? c.after)?.kind !== "settings",
      );
      if (!kept.length) return;
      for (const { before, after } of kept)
        if (before && !after) versions.current.set(before.id, before.version!);
      undone.current = [];
      const last = done.current.at(-1);
      const [change] = kept,
        previous = last?.changes[0];
      if (
        last &&
        kept.length === 1 &&
        last.changes.length === 1 &&
        previous?.after?.id === change.after?.id &&
        Date.now() - last.at < 3000 &&
        typed(change) &&
        typed(previous!)
      )
        done.current[done.current.length - 1] = {
          changes: [{ before: previous!.before, after: change.after }],
          at: Date.now(),
        };
      else
        done.current = [
          ...done.current.slice(1 - limit),
          { changes: kept, at: Date.now() },
        ];
      update();
    },
    [update],
  );
  const forget = useCallback(
    (id: number, all = false) => {
      const about = (c: Change) => (c.before ?? c.after)?.id === id;
      const at = done.current
        .map((e) => e.changes.some(about))
        .lastIndexOf(true);
      done.current = done.current
        .map((e, i) =>
          all || i === at
            ? { ...e, changes: e.changes.filter((c) => !about(c)) }
            : e,
        )
        .filter((e) => e.changes.length);
      update();
    },
    [update],
  );
  const clear = useCallback(() => {
    done.current = [];
    undone.current = [];
    update();
  }, [update]);
  const keepDeletions = useCallback(() => {
    done.current = done.current.filter((e) => e.changes.every((c) => !c.after));
    undone.current = [];
    update();
  }, [update]);
  async function step({ before: from, after: to }: Change) {
    const id = (from ?? to)!.id;
    const current = now().find((x) => x.id === id);
    if (from && to) {
      if (!current)
        throw new ChangedElsewhere("“" + to.title + "” no longer exists.");
      const next = reapply(from, to, current);
      const { automaticDates: _, ...data } = next.data;
      await putBack({ ...next, data });
    } else if (from && current) {
      await request("items/" + id + "?version=" + current.version, {
        method: "DELETE",
      });
      versions.current.set(id, current.version!);
    } else if (to && !current)
      await restoreItem({ ...to, version: versions.current.get(id) });
  }
  async function run(back: boolean) {
    const source = back ? done : undone,
      target = back ? undone : done;
    const entry = source.current.at(-1);
    if (!entry || busy.current) return;
    busy.current = true;
    const changes = back
      ? entry.changes
          .map(({ before, after }) => ({ before: after, after: before }))
          .reverse()
      : entry.changes;
    const failed: unknown[] = [];
    const kept: Change[] = [];
    for (const [i, change] of changes.entries())
      try {
        await step(change);
        kept.push(back ? entry.changes[changes.length - 1 - i] : change);
      } catch (e) {
        failed.push(e);
      }
    source.current = source.current.filter((e) => e !== entry);
    if (kept.length)
      target.current = [
        ...target.current,
        { changes: back ? kept.reverse() : kept, at: 0 },
      ];
    const lost = entry.changes.filter((c) => !kept.includes(c));
    if (failed.some((e) => e instanceof TypeError))
      source.current = [...source.current, { changes: lost, at: 0 }];
    busy.current = false;
    update();
    const [first] = kept;
    const [problem] = failed;
    return {
      error: problem
        ? problem instanceof Error
          ? problem.message
          : String(problem)
        : "",
      count: kept.length,
      title: (first?.after ?? first?.before)?.title,
      kinds: [
        ...new Set(entry.changes.map((c) => (c.before ?? c.after)!.kind)),
      ],
    };
  }
  return {
    record,
    forget,
    clear,
    keepDeletions,
    undo: () => run(true),
    redo: () => run(false),
    canUndo: done.current.length > 0,
    canRedo: undone.current.length > 0,
  };
}

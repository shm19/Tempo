import { NavListRow } from "./NavListRow";
import { SmartIcon } from "./SmartIcon";
import { moved } from "./lists";
import { smartCount, uniqueName } from "./smartLists";
import type { Item, SmartList } from "./model";

export function SmartListNav({
  items,
  lists,
  today,
  selected,
  open,
  edit,
  change,
}: {
  items: Item[];
  lists: SmartList[];
  today: string;
  selected?: string;
  open: (id: string) => void;
  edit: (id: string) => void;
  change: (next: SmartList[], message: string, undo?: boolean) => void;
}) {
  return (
    <>
      {lists.map((l, i) => {
        const move = (by: number) => () =>
          change(moved(lists, i, by), "Moved “" + l.name + "”");
        return (
          <NavListRow
            key={l.id}
            nested
            name={l.name}
            icon={<SmartIcon name={l.icon} />}
            count={smartCount(items, l.filter, today)}
            current={selected === l.id}
            open={() => open(l.id)}
            actions={{
              nameLabel: "Smart list name",
              nameOk: (name) => uniqueName(name, lists, l.id),
              rename: (name) =>
                change(
                  lists.map((x) => (x.id === l.id ? { ...x, name } : x)),
                  "Renamed to “" + name + "”",
                ),
              editFilter: () => edit(l.id),
              up: i ? move(-1) : undefined,
              down: i < lists.length - 1 ? move(1) : undefined,
              remove: () =>
                change(
                  lists.filter((x) => x.id !== l.id),
                  "Deleted smart list “" + l.name + "”",
                  true,
                ),
            }}
          />
        );
      })}
    </>
  );
}

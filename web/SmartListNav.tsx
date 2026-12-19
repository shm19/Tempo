import { useEffect, useState, type KeyboardEvent } from "react";
import { Check, Ellipsis } from "lucide-react";
import { Counter } from "./Counter";
import { SmartIcon } from "./SmartIcon";
import { smartCount, todaySmartList, uniqueName } from "./smartLists";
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
  const [menu, setMenu] = useState<string>();
  const [renaming, setRenaming] = useState<string>();
  const [name, setName] = useState("");
  useEffect(() => {
    if (!menu) return;
    document
      .querySelector<HTMLElement>(".smartMenu [role=menuitem]:enabled")
      ?.focus();
    const away = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".smartMenu, .smartMenuButton"))
        setMenu(undefined);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [menu]);
  function menuKeys(e: KeyboardEvent<HTMLDivElement>) {
    const items = [
      ...e.currentTarget.querySelectorAll<HTMLElement>(
        "[role=menuitem]:enabled",
      ),
    ];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      items[(n + items.length) % items.length]?.focus();
    };
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
    else if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      e.stopPropagation();
      const button =
        e.currentTarget.parentElement?.querySelector<HTMLElement>(
          ".smartMenuButton",
        );
      setMenu(undefined);
      if (e.key === "Escape") button?.focus();
    }
  }
  const move = (i: number, by: number) => {
    const next = [...lists];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    change(next, "Moved “" + lists[i].name + "”");
  };
  return (
    <>
      {lists.map((l, i) => (
        <div className="smartRow" key={l.id}>
          <button
            title={l.name}
            aria-label={l.name}
            aria-current={selected === l.id ? "page" : undefined}
            className={selected === l.id ? "current" : ""}
            onClick={() => open(l.id)}
          >
            <SmartIcon name={l.icon} />
            <span className="grow ellipsis">{l.name}</span>
            <small>
              <Counter value={smartCount(items, l.filter, today)} />
            </small>
          </button>
          {l.id !== todaySmartList.id && (
            <button
              className="smartMenuButton"
              aria-label={"Options for " + l.name}
              aria-haspopup="menu"
              aria-expanded={menu === l.id}
              onClick={() => setMenu(menu === l.id ? undefined : l.id)}
            >
              <Ellipsis />
            </button>
          )}
          {menu === l.id && (
            <div
              className="smartMenu"
              role="menu"
              aria-label={"Options for " + l.name}
              onKeyDown={menuKeys}
            >
              <button
                role="menuitem"
                onClick={() => {
                  setRenaming(l.id);
                  setName(l.name);
                  setMenu(undefined);
                }}
              >
                Rename
              </button>
              <button
                role="menuitem"
                onClick={() => {
                  setMenu(undefined);
                  edit(l.id);
                }}
              >
                Edit filter
              </button>
              <button
                role="menuitem"
                disabled={lists[i - 1]?.id === todaySmartList.id || i === 0}
                onClick={() => {
                  setMenu(undefined);
                  move(i, -1);
                }}
              >
                Move up
              </button>
              <button
                role="menuitem"
                disabled={i === lists.length - 1}
                onClick={() => {
                  setMenu(undefined);
                  move(i, 1);
                }}
              >
                Move down
              </button>
              <button
                role="menuitem"
                onClick={() => {
                  setMenu(undefined);
                  change(
                    lists.filter((x) => x.id !== l.id),
                    "Deleted smart list “" + l.name + "”",
                    true,
                  );
                }}
              >
                Delete
              </button>
            </div>
          )}
          {renaming === l.id && (
            <form
              className="flex"
              onSubmit={(e) => {
                e.preventDefault();
                if (!uniqueName(name, lists, l.id)) return;
                change(
                  lists.map((x) =>
                    x.id === l.id ? { ...x, name: name.trim() } : x,
                  ),
                  "Renamed to “" + name.trim() + "”",
                );
                setRenaming(undefined);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setRenaming(undefined);
              }}
            >
              <input
                className="grow"
                autoFocus
                aria-label="Smart list name"
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <button
                aria-label="Save name"
                disabled={!uniqueName(name, lists, l.id)}
              >
                <Check />
              </button>
            </form>
          )}
        </div>
      ))}
    </>
  );
}

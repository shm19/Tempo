import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Ellipsis,
  ListFilter,
  Pencil,
  Trash2,
} from "lucide-react";
import { Counter } from "./Counter";
import "./TaskActions.css";

export type ListActions = {
  nameLabel: string;
  nameOk: (name: string) => boolean;
  rename?: (name: string) => void;
  editFilter?: () => void;
  up?: () => void;
  down?: () => void;
  remove?: () => void;
};
type Place = { left: number; top: number };

export function NavListRow({
  name,
  icon,
  count,
  current,
  open,
  target,
  nested,
  actions,
}: {
  name: string;
  icon: ReactNode;
  count: number;
  current: boolean;
  open: () => void;
  target?: HTMLAttributes<HTMLButtonElement>;
  nested?: boolean;
  actions: ListActions;
}) {
  const [menu, setMenu] = useState<Place>();
  const more = useRef<HTMLButtonElement>(null);
  const countId = useId();
  return (
    <div
      className={"smartRow" + (nested ? " nested" : "")}
      onContextMenu={(e) => {
        e.preventDefault();
        setMenu({ left: e.clientX, top: e.clientY });
      }}
    >
      <button
        {...target}
        title={name}
        aria-label={name}
        aria-describedby={countId}
        aria-current={current ? "page" : undefined}
        className={current ? "current" : ""}
        onClick={open}
      >
        {icon}
        <span className="grow ellipsis">{name}</span>
        <small id={countId}>
          <Counter value={count} />
        </small>
      </button>
      <button
        ref={more}
        className="smartMenuButton"
        aria-label={"Options for " + name}
        aria-haspopup="menu"
        aria-expanded={!!menu}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setMenu(menu ? undefined : { left: rect.left, top: rect.bottom });
        }}
      >
        <Ellipsis />
      </button>
      {menu &&
        createPortal(
          <ListMenu
            key={menu.left + "," + menu.top}
            name={name}
            place={menu}
            actions={actions}
            trigger={more}
            close={() => setMenu(undefined)}
          />,
          document.body,
        )}
    </div>
  );
}

function ListMenu({
  name,
  place,
  actions,
  trigger,
  close,
}: {
  name: string;
  place: Place;
  actions: ListActions;
  trigger: React.RefObject<HTMLButtonElement | null>;
  close: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<string>();
  const renaming = draft !== undefined;
  const closeRef = useRef(close);
  useLayoutEffect(() => {
    closeRef.current = close;
  });
  useLayoutEffect(() => {
    const menu = root.current!;
    const fit = (at: number, size: number, room: number) =>
      Math.max(8, Math.min(at, room - size - 8)) + "px";
    menu.style.left = fit(place.left, menu.offsetWidth, window.innerWidth);
    menu.style.top = fit(place.top, menu.offsetHeight, window.innerHeight);
    menu
      .querySelector<HTMLElement>("input, [role=menuitem]:enabled")
      ?.focus({ preventScroll: true });
  }, [place, renaming]);
  useLayoutEffect(() => {
    const outside = (e: Event) => {
      if (
        e.target instanceof Node &&
        !root.current?.contains(e.target) &&
        !trigger.current?.contains(e.target)
      )
        closeRef.current();
    };
    const away = () => closeRef.current();
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("scroll", outside, true);
    window.addEventListener("resize", away);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", outside, true);
      window.removeEventListener("resize", away);
    };
  }, [trigger]);
  function finish() {
    close();
    trigger.current?.focus();
  }
  function keys(e: KeyboardEvent<HTMLDivElement>) {
    e.stopPropagation();
    if (e.key === "Escape" || (e.key === "Tab" && !renaming)) {
      e.preventDefault();
      finish();
      return;
    }
    if (renaming) return;
    const entries = [
      ...e.currentTarget.querySelectorAll<HTMLElement>(
        "[role=menuitem]:enabled",
      ),
    ];
    const at = entries.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: at + 1,
      ArrowUp: at - 1,
      Home: 0,
      End: entries.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    entries[(next + entries.length) % entries.length]?.focus();
  }
  const entry = (
    label: string,
    icon: ReactNode,
    run: (() => void) | undefined,
    red = false,
  ) => (
    <button
      role="menuitem"
      className={red ? "red" : undefined}
      disabled={!run}
      onClick={() => {
        finish();
        run?.();
      }}
    >
      {icon}
      {label}
    </button>
  );
  const valid = renaming && actions.nameOk(draft);
  return (
    <div
      ref={root}
      className="taskActionMenu"
      role={renaming ? "group" : "menu"}
      aria-label={"Options for " + name}
      onKeyDown={keys}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {renaming ? (
        <form
          className="flex"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            finish();
            if (draft.trim() !== name) actions.rename?.(draft.trim());
          }}
        >
          <input
            className="grow"
            aria-label={actions.nameLabel}
            maxLength={60}
            value={draft}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button aria-label="Save name" disabled={!valid}>
            <Check />
          </button>
        </form>
      ) : (
        <>
          <button
            role="menuitem"
            disabled={!actions.rename}
            onClick={() => setDraft(name)}
          >
            <Pencil />
            Rename
          </button>
          {actions.editFilter &&
            entry("Edit filter", <ListFilter />, actions.editFilter)}
          {entry("Move up", <ArrowUp />, actions.up)}
          {entry("Move down", <ArrowDown />, actions.down)}
          <hr />
          {entry("Delete", <Trash2 />, actions.remove, true)}
        </>
      )}
    </div>
  );
}

import { clockZone, setClockZone, todayKey, wall, zoneOf } from "./clock";
import type { ListChange } from "./lists";
import { withAutomaticHabits } from "./automaticHabits";
import { Workout } from "./Workout";
import { Food } from "./FoodPlanner";
import { Expenses } from "./Expenses";
import { QuickExpense } from "./QuickExpense";
import {
  hasMacNotifications,
  useMacNotifications,
  useReminderPost,
} from "./macNotifications";
import { calendarOf, makeCalendar } from "./calendar";
import { CalendarProvider } from "./CalendarContext";
import { clearNoSpend } from "./expenseData";
import { Spending } from "./Spending";
import { deletionMotion, restoreItem } from "./deletion";
import { usePointer } from "./pointer";
import { useHistory, type Change } from "./history";
import { Counter } from "./Counter";
import { usePageTurn } from "./pageTurn";
import { clearPaneGhosts, closePane } from "./paneClose";
import { WorkspaceSearch } from "./WorkspaceSearch";
import type { Proceed, SaveGuard } from "./Autosave";
import { useTaskDrag } from "./taskDrag";
import { Disclosure, stored, useRemembered } from "./Disclosure";
import { useConfirm, Confirmations } from "./Feedback";
import { Alert } from "./Feedback";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Reminder } from "./Reminder";
import { createRoot } from "react-dom/client";
import {
  ChartColumn,
  Wallet,
  AudioLines,
  CalendarDays,
  CalendarRange,
  BookHeart,
  Target,
  ChartNoAxesCombined,
  ListChecks,
  Timer,
  Utensils,
  Dumbbell,
  Settings2,
  Menu,
  PanelLeftClose,
  Plus,
  X,
  RefreshCw,
  Redo2,
  Undo2,
  Search,
  LockKeyhole,
  Check,
} from "lucide-react";
import "./Fonts.css";
import "./style.css";
import { Calendar, Focus, FocusClock, Insights } from "./Planner";
import {
  journalFor,
  onToday,
  fallbackList,
  getListSlots,
  type ListSlot,
  type Draft,
  type Item,
  type SmartList,
  afterEdit,
} from "./model";
import { SmartListNav } from "./SmartListNav";
import { NavListRow } from "./NavListRow";
import { moved, replaceList } from "./lists";
import { SmartIcon } from "./SmartIcon";
import { getSmartLists, uniqueName } from "./smartLists";
import {
  blankFilter,
  filterKey,
  replaceInFilters,
  saveFilter,
  type TaskFilter,
} from "./taskFilter";
import { Daily, Writing, Habits } from "./Personal";
import { preference } from "./preference";
import { Settings } from "./Settings";
import { EmojiPicker, ListIcon, ListEmojis } from "./EmojiPicker";
import { Tasks, QuickDialog, type CaptureDraft } from "./Tasks";
import { Editor } from "./Editor";
import { list, request, token, write } from "./api";
import "./Corners.css";
import "./Motion.css";
const views = [
  ["Today", CalendarDays],
  ["Tasks", ListChecks],
  ["Calendar", CalendarRange],
  ["Focus", Timer],
  ["Food", Utensils],
  ["Workout", Dumbbell],
  ["Insights", ChartNoAxesCombined],
] as const;
const [todayView, tasksView, ...restViews] = views;
const reflectViews = [
  ["Journal", BookHeart],
  ["Habits", Target],
] as const;
const sidebarKey = "tempo.sidebar.compact";
const fold = (open: boolean) => "fold" + (open ? "" : " shut");
function ago(time: number) {
  const minutes = Math.floor((Date.now() - time) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes + " min ago";
  return new Date(time).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: clockZone() || undefined,
  });
}
export function App() {
  return (
    <Confirmations>
      <Workspace />
    </Confirmations>
  );
}
function Workspace() {
  usePointer();
  const ask = useConfirm();
  const [compact, setCompact] = useState(
    () => stored.get(sidebarKey) === "yes",
  );
  function changeSidebar(value: boolean) {
    setCompact(value);
    stored.set(sidebarKey, value ? "yes" : "no");
  }

  const [rawItems, setItems] = useState<Item[]>([]),
    [today, day] = useState(todayKey),
    [page, setPage] = useState("Today"),
    [selected, select] = useState<string>(),
    [smartId, setSmartId] = useState<string>(),
    [editSmart, setEditSmart] = useState(false),
    [limitsFirst, setLimitsFirst] = useState(false),
    [smartUndo, setSmartUndo] = useState<{
      text: string;
      row: SmartList;
      index: number;
    }>(),
    [expenseId, setExpenseId] = useState<number>(),
    [editor, edit] = useState<Draft | Item>(),
    [searching, setSearching] = useState(false),
    [habitTarget, setHabitTarget] = useState<{ id: number; key: number }>(),
    [quick, setQuick] = useState(false),
    [quickExpense, setQuickExpense] = useState(false),
    [menu, open] = useState(false),
    [calendarId, setCalendarId] = useState(""),
    [telegram, configured] = useState(false),
    [focusId, choose] = useState<number>(),
    [locked, lock] = useState(false),
    [ready, loaded] = useState(false),
    [error, fail] = useState(""),
    [message, notify] = useState<{
      text: string;
      error: boolean;
    }>(),
    [deleted, setDeleted] = useState<Item[]>([]),
    [added, setAdded] = useState<{ item: Item; detail?: string }>(),
    [listEmoji, chooseEmoji] = useState(""),
    [savingIcon, setSavingIcon] = useState(false),
    [listChange, setListChange] = useState<ListChange>(),
    [listName, rename] = useState(""),
    [creating, create] = useState(false),
    [syncedAt, setSyncedAt] = useState(Date.now()),
    [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);
  const items = useMemo(
    () => withAutomaticHabits(rawItems, today),
    [rawItems, today],
  );
  const calendar = calendarOf(items);
  const cal = useMemo(() => makeCalendar(calendar), [calendar]);
  const collapsed = compact && !creating;
  const connection = error
    ? "Disconnected"
    : location.hostname === "127.0.0.1" || location.hostname === "localhost"
      ? "Local workspace"
      : "Self-hosted";
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
  const version = useRef(0);
  const [draftCache] = useState(() => new Map<string, CaptureDraft>());
  const quickInput = useRef<HTMLInputElement>(null);
  const expenseDraft = useRef("");
  const sidebarToggle = useRef<HTMLButtonElement>(null);
  const [pageTurns, turnPages] = useState<Record<string, number>>({});
  const rawNow = useRef(rawItems);
  const itemsNow = useRef(items);
  itemsNow.current = items;
  const addFocus = useRef(false);
  const taskPage = page === "Today" || page === "Tasks";
  const capture = useCallback(() => {
    open(false);
    setQuick(true);
  }, []);
  useLayoutEffect(() => {
    if (locked || !ready || quick || quickExpense || searching) return;
    function shortcut(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        event.code === "KeyS" &&
        event.altKey &&
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.isComposing &&
        !event.defaultPrevented &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        if (event.repeat) return;
        open(false);
        setQuickExpense(true);
        return;
      }
      if (
        event.code === "KeyA" &&
        event.altKey &&
        !(event.metaKey || event.ctrlKey || event.shiftKey) &&
        !event.isComposing &&
        !event.defaultPrevented &&
        !(
          target instanceof Element &&
          target.closest("input, textarea, select, [contenteditable]")
        ) &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        if (event.repeat) return;
        if (taskPage) quickInput.current?.focus();
        else {
          addFocus.current = true;
          go("Tasks");
        }
        return;
      }
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.isComposing ||
        event.defaultPrevented ||
        document.querySelector("dialog[open]")
      )
        return;
      if (
        !event.shiftKey &&
        (event.key.toLowerCase() === "f" || event.code === "KeyF")
      ) {
        event.preventDefault();
        if (!event.repeat) setSearching(true);
      } else if (event.key.toLowerCase() === "z") {
        const field = target?.closest?.<HTMLInputElement>(
          'input:not([type="checkbox"]), textarea, [contenteditable]',
        );
        if (field && !(field.closest(".capture") && field.value === "")) return;
        event.preventDefault();
        if (!event.repeat) historyKey.current(!event.shiftKey);
      } else if (!event.shiftKey && event.code === "KeyB") {
        event.preventDefault();
        if (!event.repeat) sidebarToggle.current?.click();
      } else if (
        (!editor || editor.kind === "journal" || editor.kind === "note") &&
        event.shiftKey &&
        event.key === "Enter"
      ) {
        event.preventDefault();
        if (!event.repeat) capture();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [
    locked,
    ready,
    editor,
    quick,
    quickExpense,
    searching,
    capture,
    page,
    taskPage,
  ]);
  useEffect(() => {
    if (addFocus.current && taskPage) {
      addFocus.current = false;
      quickInput.current?.focus();
    }
  }, [page, taskPage]);
  const zone = zoneOf(rawItems);
  const [seenZone, seeZone] = useState(clockZone);
  if (ready && zone !== seenZone) {
    seeZone(zone);
    setClockZone(zone);
    day(todayKey());
  }
  const postReminders = useReminderPost();
  const remindMac = useCallback(async () => {
    if (!hasMacNotifications()) return;
    const before = version.current;
    try {
      const data = await list();
      if (before !== version.current) return;
      const now = wall(undefined, zoneOf(data)).date;
      postReminders(withAutomaticHabits(data, now), now);
    } catch {
      return;
    }
  }, [postReminders]);
  const hold = useCallback((next: Item[]) => {
    rawNow.current = next;
    setItems(next);
  }, []);
  const refresh = useCallback(async () => {
    const id = ++version.current;
    try {
      const [data, status] = await Promise.all([
        list(),
        request("status").then((r) => r.json()),
      ]);
      if (id !== version.current) return;
      hold(data);
      configured(status.telegram);
      setCalendarId(status.calendar || "");
      lock(false);
      loaded(true);
      setSyncedAt(Date.now());
      fail("");
      return data;
    } catch (e) {
      if (id === version.current) fail(String(e));
    }
  }, [hold]);
  const history = useHistory(() => rawNow.current);
  const forgetHistory = history.clear;
  useEffect(() => {
    function reset() {
      draftCache.clear();
      setDeleted([]);
      notify(undefined);
      lock(true);
      setSearching(false);
      setQuick(false);
      setQuickExpense(false);
      expenseDraft.current = "";
      hold([]);
      forgetHistory();
      edit(undefined);
      loaded(false);
      sessionStorage.removeItem("tempo-access");
    }
    function reload() {
      if (locked) return;
      if (document.visibilityState === "visible" && !editor) void refresh();
      else void remindMac();
    }
    const t = setInterval(() => {
      day(todayKey());
      reload();
    }, 30000);
    window.addEventListener("locked", reset);
    window.addEventListener("focus", reload);
    if (!ready && !locked) void refresh();
    return () => {
      window.removeEventListener("locked", reset);
      window.removeEventListener("focus", reload);
      clearInterval(t);
    };
  }, [
    refresh,
    remindMac,
    ready,
    editor,
    locked,
    hold,
    forgetHistory,
    draftCache,
  ]);
  const smartLists = getSmartLists(items);
  const smart = smartLists.find((l) => l.id === smartId);
  useEffect(() => {
    document.title = (smart?.name ?? (selected || page)) + " · Tempo";
  }, [page, selected, smart?.name]);
  useEffect(() => {
    if (message && !message.error) {
      const t = setTimeout(() => notify(undefined), 3500);
      return () => clearTimeout(t);
    }
  }, [message]);
  function help(text: string, error = false) {
    notify({ text: text.replace(/^Error: /, ""), error });
  }
  const [editorKey, nextEditor] = useState(0);
  const guard: SaveGuard = useRef(null);
  const [changed, markChanged] = useState(false);
  const pane = editor?.kind === "task";
  const writing = editor?.kind === "note" || editor?.kind === "journal";
  const activeId = pane && "id" in editor ? editor.id : undefined;
  useLayoutEffect(() => {
    if (pane) clearPaneGhosts();
  }, [pane, editorKey]);
  function leave(next: Proceed) {
    function proceed(saved?: Item) {
      guard.current = null;
      edit(undefined);
      next(saved);
    }
    if (guard.current) guard.current(proceed);
    else proceed();
  }
  function inspect(item: Item | Draft, opened?: () => void) {
    if (
      item === editor ||
      ("id" in item &&
        editor &&
        "id" in editor &&
        item.id === editor.id &&
        items.includes(item))
    )
      return;
    const requested = item;
    leave((saved) => {
      const item =
        saved?.kind === "journal" &&
        requested.kind === "journal" &&
        !("id" in requested) &&
        saved.date === requested.date
          ? saved
          : requested;
      if (item.kind === "note" || item.kind === "journal") {
        const target = "Journal";
        if (page !== target) navigate(target);
      }
      markChanged(
        "id" in item
          ? item.kind === "journal" &&
              item.data.mood !== items.find((x) => x.id === item.id)?.data.mood
          : item.kind === "journal"
            ? !!item.data.mood
            : item.kind !== "focus" && !!item.title.trim(),
      );
      nextEditor((i) => i + 1);
      edit(item);
      opened?.();
    });
  }
  function go(target: string, filter?: string) {
    leave(() => navigate(target, filter));
  }
  function navigate(target: string, filter?: string) {
    setHabitTarget(undefined);
    setPage(target);
    if (target === "Tasks" && filter) setListsOpen(true);
    if (reflectViews.some(([v]) => v === target)) setReflectOpen(true);
    if (["Expenses", "Spending"].includes(target)) setMoneyOpen(true);
    select(filter);
    setSmartId(undefined);
    setEditSmart(false);
    setLimitsFirst(false);
    setExpenseId(undefined);
    open(false);
    choose(undefined);
    window.scrollTo(0, 0);
  }
  function openSmart(id: string, editing = false) {
    leave(() => {
      navigate("Tasks");
      setListsOpen(true);
      setSmartId(id);
      setEditSmart(editing);
    });
  }
  async function writeSmart(next: SmartList[]) {
    const latest = preference(itemsNow.current, today);
    await put(
      {
        ...latest,
        data: { ...latest.data, smartLists: next },
      },
      true,
    );
  }
  async function changeSmartLists(
    next: SmartList[],
    message: string,
    undo = false,
    via?: (next: SmartList[]) => Promise<boolean>,
  ) {
    const previous = getSmartLists(items);
    try {
      if (via) {
        if (!(await via(next))) return;
      } else await writeSmart(next);
      if (smartId && !next.some((l) => l.id === smartId)) navigate("Tasks");
      const index = previous.findIndex((l) => !next.some((n) => n.id === l.id));
      if (undo && index >= 0)
        setSmartUndo({ text: message, row: previous[index], index });
      else help(message);
    } catch (e) {
      help(String(e), true);
    }
  }
  function saveSmart(name: string, icon: string, filter: TaskFilter) {
    const id = crypto.randomUUID();
    void changeSmartLists(
      [...smartLists, { id, name, icon, filter }],
      "Saved smart list “" + name + "”",
    );
  }
  async function undoSmart() {
    if (!smartUndo) return;
    try {
      const now = getSmartLists(itemsNow.current).filter(
        (l) => l.id !== smartUndo.row.id,
      );
      now.splice(Math.min(smartUndo.index, now.length), 0, smartUndo.row);
      await writeSmart(now);
      setSmartUndo(undefined);
      help("Restored smart list");
    } catch (e) {
      help(String(e), true);
    }
  }
  function openExpense(id: number) {
    leave(() => {
      navigate("Expenses");
      setExpenseId(id);
    });
  }
  const keep = (saved: Item) =>
    hold(
      [saved, ...rawNow.current.filter((t) => t.id !== saved.id)].sort(
        (a, b) => b.id - a.id,
      ),
    );
  async function store(x: Draft | Item): Promise<Change & { after: Item }> {
    const before =
      "id" in x ? rawNow.current.find((t) => t.id === x.id) : undefined;
    const { automaticDates: _, ...data } = x.data;
    const after = await write({ ...x, data });
    version.current++;
    keep(after);
    return { before, after };
  }
  async function put(x: Draft | Item, quiet = false) {
    const change = await store(x);
    const saved = change.after;
    if (change.before || !("id" in x)) history.record([change]);
    const cleared = clearNoSpend(
      items.find((t) => t.kind === "settings"),
      saved,
    );
    if (cleared) {
      try {
        const next = await write(cleared);
        version.current++;
        keep(next);
      } catch (e) {
        help(e instanceof Error ? e.message : String(e), true);
      }
    }
    if (saved.kind === "task" && saved.data.repeat) await refresh();
    const noun = {
      workoutMove: "Move",
      workoutGroup: "Workout group",
      workoutDay: "Workout",
      foodRecipe: "Recipe",
      foodDay: "Food log",
      expense: "Expense",
      task: "Task",
      habit: "Habit",
      activity: "Activity",
      focus: "Focus session",
      note: "Note",
      journal: "Journal entry",
      settings: "Settings",
    }[x.kind];
    if (!quiet) help(noun + ("id" in x ? " updated" : " saved"));
    return saved;
  }
  const stepping = useRef(false);
  async function each<T>(
    xs: T[],
    run: (x: T) => Promise<Change>,
    message: string,
  ) {
    if (stepping.current) return;
    stepping.current = true;
    const changes: Change[] = [];
    let problem = "";
    for (const x of xs)
      try {
        changes.push(await run(x));
      } catch (e) {
        problem = e instanceof Error ? e.message : String(e);
      }
    history.record(changes);
    stepping.current = false;
    if (problem || changes.some((c) => c.after?.data.repeat)) await refresh();
    if (problem)
      help(
        xs.length -
          changes.length +
          " of " +
          xs.length +
          " tasks were not changed. " +
          problem,
        true,
      );
    else help(message);
  }
  async function erase(x: Item): Promise<Change> {
    await request("items/" + x.id + "?version=" + x.version, {
      method: "DELETE",
    });
    version.current++;
    hold(rawNow.current.filter((t) => t.id !== x.id));
    return { before: x };
  }
  function stepHistory(back: boolean) {
    const open = editor && "id" in editor ? editor.id : undefined;
    leave(async () => {
      if (stepping.current) return;
      stepping.current = true;
      try {
        await takeStep(back, open);
      } finally {
        stepping.current = false;
      }
    });
  }
  async function takeStep(back: boolean, open?: number) {
    if (!(await refresh()))
      return help("Could not load the latest data. Try again.", true);
    const result = await (back ? history.undo() : history.redo());
    if (!result) return;
    setDeleted([]);
    setAdded(undefined);
    const data = await refresh();
    turnPages((turns) => ({
      ...turns,
      ...Object.fromEntries(
        result.kinds.map((kind) => [kind, (turns[kind] ?? 0) + 1]),
      ),
    }));
    const again = data?.find((x) => x.id === open);
    if (again) {
      markChanged(false);
      nextEditor((i) => i + 1);
      edit(again);
    }
    if (result.error) help(result.error, true);
    else
      help(
        (back ? "Undid " : "Redid ") +
          (result.count > 1
            ? result.count + " changes"
            : "the change to “" + (result.title || "Untitled") + "”"),
      );
  }
  const turns = (prefix: string) =>
    Object.entries(pageTurns)
      .filter(([kind]) => kind.startsWith(prefix))
      .reduce((n, [, count]) => n + count, 0);
  const historyKey = useRef(stepHistory);
  useLayoutEffect(() => {
    historyKey.current = stepHistory;
  });
  function putOutsidePane(x: Draft | Item) {
    if (!("id" in x) || x.id !== activeId) return put(x);
    const before = items.find((t) => t.id === x.id) ?? x;
    return new Promise<Item>((resolve, reject) =>
      leave((saved) => {
        put(afterEdit(before, x, saved)).then(resolve, reject);
      }),
    );
  }
  async function remove(x: Item, quiet = false) {
    await request("items/" + x.id + "?version=" + x.version, {
      method: "DELETE",
    });
    await deletionMotion(x.id);
    version.current++;
    hold(rawNow.current.filter((t) => t.id !== x.id));
    history.record([{ before: x }]);
    if (quiet) return;
    setDeleted((prev) => [x, ...prev]);
    window.setTimeout(() => dismissUndo(x), 10000);
  }
  function dismissUndo(x: Item) {
    setDeleted((prev) => prev.filter((item) => item !== x));
  }
  function announce(item: Item, detail?: string) {
    const entry = { item, detail };
    setAdded(entry);
    window.setTimeout(
      () => setAdded((a) => (a === entry ? undefined : a)),
      10000,
    );
  }
  async function undoAdd(button: HTMLButtonElement) {
    if (!added) return;
    const x = items.find((t) => t.id === added.item.id) ?? added.item;
    button.disabled = true;
    try {
      await request("items/" + x.id + "?version=" + x.version, {
        method: "DELETE",
      });
      await deletionMotion(x.id);
      version.current++;
      hold(rawNow.current.filter((t) => t.id !== x.id));
      history.forget(x.id, true);
      setAdded(undefined);
      help("Removed “" + x.title + "”");
    } catch (e) {
      button.disabled = false;
      help(String(e), true);
    }
  }
  async function undo(x: Item, button: HTMLButtonElement) {
    button.disabled = true;
    try {
      await restoreItem(x);
      history.forget(x.id);
      dismissUndo(x);
      await refresh();
      requestAnimationFrame(() => void deletionMotion(x.id, true));
      help("Restored “" + x.title + "”");
    } catch (e) {
      button.disabled = false;
      help(String(e), true);
    }
  }
  const slots = getListSlots(items);
  const lists = slots.map((l) => l.name);
  const knownTags = useMemo(() => {
    const seen = new Map<string, string>();
    for (const x of items)
      if (x.kind === "journal")
        for (const raw of x.data.tags ?? []) {
          const tag = raw.normalize("NFC");
          if (!seen.has(tag.toLowerCase())) seen.set(tag.toLowerCase(), tag);
        }
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
  }, [items]);
  const prefs = preference(items, today);
  const icons = prefs.data.listIcons || {};
  const emojis = slots.map(({ name, slot }) => ({
    slot,
    emoji: Object.hasOwn(icons, name) ? icons[name] : "",
  }));
  async function moveList(name: string, listOrder: ListSlot[]) {
    const latest = preference(itemsNow.current, today);
    try {
      await put({ ...latest, data: { ...latest.data, listOrder } }, true);
      help("Moved “" + name + "”");
    } catch (e) {
      help(String(e), true);
    }
  }
  function changeList(from: string, to?: string) {
    leave(async () => {
      const latest = preference(itemsNow.current, today);
      const data = replaceList(
        latest.data,
        getListSlots(itemsNow.current),
        from,
        to,
      );
      const target = to ?? fallbackList;
      try {
        await request("lists/replace", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            from,
            to: target,
            settings: { ...latest, data },
          }),
        });
        const drafts = [...draftCache];
        draftCache.clear();
        const kept = drafts.some(([key]) => key === target);
        for (const [key, draft] of drafts)
          if (key !== from || !kept)
            draftCache.set(key === from ? target : key, {
              ...draft,
              list: draft.list === from ? target : draft.list,
            });
        replaceInFilters(from, to);
        setSmartUndo(undefined);
        history.keepDeletions();
        await refresh();
        setListChange({ from, to: target });
        if (selected === from) navigate("Tasks", to);
        help(to ? "Renamed to “" + to + "”" : "Deleted list “" + from + "”");
      } catch (e) {
        help(String(e), true);
      }
    });
  }
  function deleteList(name: string) {
    const count = items.filter(
      (x) => x.kind === "task" && x.data.list === name,
    ).length;
    ask({
      title: "Delete this list?",
      description:
        "“" +
        name +
        "” will be deleted. " +
        (count
          ? (count === 1 ? "Its task moves" : "Its " + count + " tasks move") +
            " to Inbox."
          : "It has no tasks."),
      action: "Delete",
      accept: () => changeList(name),
    });
  }
  async function changeIcon(name: string, icon: string) {
    const listIcons = { ...icons, [name]: icon };
    if (!icon) delete listIcons[name];
    setSavingIcon(true);
    try {
      await put({ ...prefs, data: { ...prefs.data, listIcons } }, true);
      help("List icon updated");
    } catch (e) {
      help(String(e), true);
    } finally {
      setSavingIcon(false);
    }
  }
  const props = {
    draftCache,
    today,
    items,
    go,
    edit: inspect,
    put,
    help,
    telegram,
    focusId,
  };
  const taskDrag = useTaskDrag({ items, put, activeId, help, leave });
  useMacNotifications(items, today, ready && !locked, postReminders, (id) => {
    if (id === "journal") return inspect(journalFor(items, today));
    const target = items.find((x) => x.kind + "-" + x.id === id);
    if (target?.kind === "habit") go("Habits");
    else if (target) inspect(target);
  });
  const [listsOpen, setListsOpen] = useRemembered("tempo.nav.lists");
  const [reflectOpen, setReflectOpen] = useRemembered("tempo.nav.reflect");
  const [moneyOpen, setMoneyOpen] = useRemembered("tempo.nav.money");
  const listsShown = listsOpen || taskDrag.dragging;
  const turn = usePageTurn(
    smartId ? "smart:" + smartId : selected ? "list:" + selected : page,
    [
      "Today",
      "Tasks",
      ...lists.map((l) => "list:" + l),
      ...smartLists.map((l) => "smart:" + l.id),
      ...[...restViews, ...reflectViews].map(([v]) => v),
      "Expenses",
      "Spending",
      "Settings",
    ],
  );
  const viewButton = ([v, Icon]: (
    typeof views | typeof reflectViews
  )[number]) => (
    <button
      key={v}
      title={v}
      aria-label={v}
      aria-current={!selected && !smartId && page === v ? "page" : undefined}
      aria-describedby={
        v === "Today" || v === "Focus" || v === "Tasks" ? "nav-" + v : undefined
      }
      className={
        (!selected && !smartId && page === v) ||
        (v === "Tasks" && page === "Tasks" && !listsShown)
          ? "current"
          : ""
      }
      onClick={() => go(v)}
    >
      <Icon />
      <span>{v}</span>
      <span className="grow" />
      {v === "Focus" && <FocusClock id="nav-Focus" />}
      {v === "Today" && (
        <small id="nav-Today">
          <Counter
            value={
              items.filter((x) => !x.data.done && onToday(x, today)).length
            }
          />
        </small>
      )}
    </button>
  );
  const menuButton = (
    <>
      <button
        className="mobile"
        aria-label="Open menu"
        onClick={() => open(true)}
      >
        <Menu />
      </button>
      <button
        className="mobile touchSearch"
        aria-label="Search workspace"
        onClick={() => setSearching(true)}
      >
        <Search />
      </button>
    </>
  );
  const editorView = editor && (
    <Editor
      key={editorKey}
      guard={guard}
      value={editor}
      changed={changed}
      lists={lists}
      knownTags={knownTags}
      put={async (x) => {
        const saved = await put(x, true);
        if (
          ("id" in editor && editor.id !== saved.id) ||
          editor.kind !== saved.kind
        ) {
          await refresh();
          help("Saved a separate copy");
        }
        edit(saved);
        return saved;
      }}
      remove={remove}
      close={() => {
        guard.current = null;
        closePane(
          document.querySelector<HTMLElement>(".taskPane.editor"),
          () => edit(undefined),
          document.querySelector<HTMLElement>(
            '.taskRow[data-selected="true"] .taskName',
          ),
        );
      }}
      start={(id) => {
        go("Focus");
        choose(id);
      }}
    />
  );
  if (locked || !ready)
    return (
      <div className="gate">
        <form
          className="box"
          onSubmit={(e) => {
            e.preventDefault();
            if (locked)
              sessionStorage.setItem(
                "tempo-access",
                String(new FormData(e.currentTarget).get("token")),
              );
            void refresh();
          }}
        >
          <h2>
            <AudioLines />
            Tempo
          </h2>
          {locked ? (
            <>
              <label>
                Server access token
                <input
                  type="password"
                  name="token"
                  required
                  autoComplete="current-password"
                />
              </label>
              <button className="primary">
                <LockKeyhole />
                Unlock
              </button>
            </>
          ) : error ? (
            <button className="secondary">Retry connection</button>
          ) : (
            <p>Opening your workspace…</p>
          )}
          {error && <Alert error>{error}</Alert>}
        </form>
      </div>
    );
  return (
    <CalendarProvider system={calendar}>
      <ListEmojis.Provider value={emojis}>
        <div
          className={
            "shell " +
            (collapsed ? "compactNav " : "") +
            (pane ? "withTask " : "") +
            (menu ? "menuOpen" : "")
          }
        >
          {menu && (
            <button
              aria-label="Close drawer"
              className="scrim"
              onClick={() => open(false)}
            />
          )}
          <nav aria-label="Workspace" id="workspaceNav">
            <div className="brand">
              <span className="wordmark">
                Tempo
                <i />
              </span>
              <span className="grow" />
              {(["Undo", "Redo"] as const).map((name) => {
                const back = name === "Undo";
                const label = name + " last change";
                return (
                  <button
                    key={name}
                    className="historyButton"
                    title={label + (back ? " · ⌘Z" : " · ⇧⌘Z")}
                    aria-label={label}
                    disabled={!(back ? history.canUndo : history.canRedo)}
                    onClick={() => stepHistory(back)}
                  >
                    {back ? <Undo2 /> : <Redo2 />}
                  </button>
                );
              })}
              <button
                className="toggleSidebar"
                ref={sidebarToggle}
                title={toggleLabel}
                aria-label={toggleLabel}
                aria-expanded={!collapsed}
                aria-controls="workspaceNav"
                onClick={() => {
                  create(false);
                  changeSidebar(!collapsed);
                }}
              >
                <PanelLeftClose />
              </button>
              <button
                className="mobile iconButton"
                aria-label="Close menu"
                onClick={() => open(false)}
              >
                <X />
              </button>
            </div>
            {viewButton(todayView)}
            <div className="navRow">
              {viewButton(tasksView)}
              <Disclosure
                className="navChevron"
                open={listsOpen}
                controls="nav-lists"
                aria-label="Lists"
                title="Lists"
                onClick={() => setListsOpen(!listsOpen)}
              />
              <small id="nav-Tasks">
                <Counter
                  value={
                    items.filter((x) => x.kind === "task" && !x.data.done)
                      .length
                  }
                />
              </small>
            </div>
            <div
              id="nav-lists"
              className={fold(listsShown)}
              inert={!listsShown}
            >
              <div className="navBlock navNested">
                {lists.map((l, i) => (
                  <NavListRow
                    key={l}
                    name={l}
                    icon={<ListIcon index={i} />}
                    count={
                      items.filter(
                        (x) =>
                          x.kind === "task" &&
                          !x.data.done &&
                          x.data.list === l,
                      ).length
                    }
                    current={selected === l}
                    open={() => go("Tasks", l)}
                    target={taskDrag.listTarget(l)}
                    actions={{
                      nameLabel: "List name",
                      nameOk: (name) =>
                        !!name.trim() &&
                        !lists.some(
                          (x) =>
                            x !== l &&
                            x.toLowerCase() === name.trim().toLowerCase(),
                        ),
                      rename:
                        l === fallbackList
                          ? undefined
                          : (name) => changeList(l, name),
                      up: i
                        ? () => void moveList(l, moved(slots, i, -1))
                        : undefined,
                      down:
                        i < lists.length - 1
                          ? () => void moveList(l, moved(slots, i, 1))
                          : undefined,
                      remove:
                        l === fallbackList ? undefined : () => deleteList(l),
                    }}
                  />
                ))}
                <SmartListNav
                  items={items}
                  lists={smartLists}
                  today={today}
                  selected={smartId}
                  open={(id) => openSmart(id)}
                  edit={(id) => openSmart(id, true)}
                  change={(next, text, undo) =>
                    void changeSmartLists(next, text, undo)
                  }
                />
                {creating && (
                  <form
                    className="flex"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const l = listName.trim();
                      if (!l) return;
                      if (lists.includes(l))
                        return help(
                          "A list with this name already exists.",
                          true,
                        );
                      const s = preference(items, today);
                      try {
                        await put({
                          ...s,
                          data: {
                            ...s.data,
                            ...(listEmoji
                              ? { listIcons: { ...icons, [l]: listEmoji } }
                              : {}),
                            lists: [...new Set([...(s.data.lists || []), l])],
                          },
                        });
                        help("List created");
                        chooseEmoji("");
                        rename("");
                        create(false);
                        go("Tasks", l);
                      } catch (e) {
                        help(String(e), true);
                      }
                    }}
                  >
                    <EmojiPicker
                      label="New list icon"
                      value={listEmoji}
                      onChange={chooseEmoji}
                    />
                    <input
                      className="grow"
                      autoFocus
                      placeholder="List name"
                      aria-label="List name"
                      maxLength={60}
                      value={listName}
                      onChange={(e) => rename(e.target.value)}
                    />
                    <button aria-label="Save list">
                      <Check />
                    </button>
                  </form>
                )}
                <button
                  aria-label="Create a list"
                  title="Create a list"
                  onClick={() => create(!creating)}
                >
                  <Plus />
                  <span>New list</span>
                </button>
              </div>
            </div>
            {restViews.map(viewButton)}
            <div className="navLabel flex">
              <Disclosure
                open={reflectOpen}
                controls="nav-reflect"
                title="Reflect"
                onClick={() => setReflectOpen(!reflectOpen)}
              >
                <span>Reflect</span>
              </Disclosure>
            </div>
            <div
              id="nav-reflect"
              className={fold(reflectOpen)}
              inert={!reflectOpen}
            >
              <div className="navBlock">{reflectViews.map(viewButton)}</div>
            </div>
            <div className="navLabel flex">
              <Disclosure
                open={moneyOpen}
                controls="nav-money"
                title="Money"
                onClick={() => setMoneyOpen(!moneyOpen)}
              >
                <span>Money</span>
              </Disclosure>
            </div>
            <div id="nav-money" className={fold(moneyOpen)} inert={!moneyOpen}>
              <div className="navBlock">
                <button
                  title="Expenses"
                  aria-label="Expenses"
                  aria-current={page === "Expenses" ? "page" : undefined}
                  className={page === "Expenses" ? "current" : ""}
                  onClick={() => go("Expenses")}
                >
                  <Wallet />
                  <span className="grow ellipsis">Expenses</span>
                </button>
                <button
                  title="Spending"
                  aria-label="Spending"
                  aria-current={page === "Spending" ? "page" : undefined}
                  className={page === "Spending" ? "current" : ""}
                  onClick={() => go("Spending")}
                >
                  <ChartColumn />
                  <span className="grow ellipsis">Spending</span>
                </button>
              </div>
            </div>
            <div className="grow" />
            <button
              className={
                "settingsLink " + (page === "Settings" ? "current" : "")
              }
              title="Settings"
              aria-label="Settings"
              aria-current={page === "Settings" ? "page" : undefined}
              onClick={() => go("Settings")}
            >
              <Settings2 />
              <span>Settings</span>
            </button>
            <div className="connection" title={connection}>
              <span className={error ? "offline" : ""} />
              <div>{error ? "Disconnected" : "Synced · " + ago(syncedAt)}</div>
              <button
                onClick={() => refresh()}
                aria-label="Refresh workspace"
                title="Refresh workspace"
              >
                <RefreshCw />
              </button>
              {token() && (
                <button
                  aria-label="Lock"
                  onClick={() => {
                    window.dispatchEvent(new Event("locked"));
                    location.reload();
                  }}
                >
                  <LockKeyhole />
                </button>
              )}
            </div>
          </nav>
          <main data-turn={turn.flip} data-dir={turn.dir}>
            {page === "Today" && (
              <div className="folio">
                <span>{cal.displayDate(today)}</span>
                <span className="rule" />
              </div>
            )}
            {page !== "Calendar" &&
              page !== "Expenses" &&
              page !== "Spending" &&
              page !== "Habits" && (
                <div className="top flex wrap">
                  {menuButton} {smart && <SmartIcon name={smart.icon} />}
                  {selected && (
                    <EmojiPicker
                      label="List icon"
                      value={emojis[lists.indexOf(selected)]?.emoji ?? ""}
                      fallback={
                        <ListIcon index={lists.indexOf(selected)} automatic />
                      }
                      disabled={savingIcon}
                      onChange={(icon) => changeIcon(selected, icon)}
                    />
                  )}{" "}
                  <h1>{smart?.name ?? (selected || page)}</h1>
                </div>
              )}
            {error && <Alert error>{error}</Alert>}
            <Reminder {...props} />
            {page === "Expenses" && (
              <Expenses
                key={turns("expense")}
                {...props}
                remove={remove}
                guard={guard}
                menuButton={menuButton}
                expenseId={expenseId}
              />
            )}
            {page === "Spending" && (
              <Spending
                {...props}
                menuButton={menuButton}
                startAtLimits={limitsFirst}
                openExpense={openExpense}
              />
            )}
            {taskPage && (
              <div className={page === "Today" ? "todayGrid" : undefined}>
                <section
                  className={
                    page === "Today"
                      ? "todayCard tasksCard taskSheet"
                      : "taskSheet"
                  }
                  aria-labelledby={
                    page === "Today" ? "today-tasks-title" : undefined
                  }
                >
                  <Tasks
                    key={(smartId ?? selected) || page}
                    listChange={listChange}
                    {...props}
                    openTomorrow={() => {
                      if (smartLists.some((l) => l.id === "tomorrow"))
                        openSmart("tomorrow");
                      else {
                        saveFilter(filterKey("Tasks"), {
                          ...blankFilter,
                          due: "tomorrow",
                        });
                        go("Tasks");
                      }
                    }}
                    smart={smart}
                    filter={smart?.filter}
                    editingSmart={editSmart}
                    setEditingSmart={setEditSmart}
                    changeSmart={(id, filter) =>
                      void changeSmartLists(
                        smartLists.map((l) =>
                          l.id === id ? { ...l, filter } : l,
                        ),
                        "Saved filter",
                      )
                    }
                    saveSmart={saveSmart}
                    smartNameOk={(name) => uniqueName(name, smartLists)}
                    put={(x) => put(x, !("id" in x))}
                    announce={announce}
                    page={page}
                    taskDrag={taskDrag}
                    quickInput={quickInput}
                    list={selected}
                    activeId={activeId}
                    remove={remove}
                    putMany={(xs, message) => each(xs, store, message)}
                    removeMany={(xs) =>
                      each(
                        xs,
                        erase,
                        "Deleted " +
                          xs.length +
                          (xs.length === 1 ? " task" : " tasks"),
                      )
                    }
                    start={(id) => {
                      go("Focus");
                      choose(id);
                    }}
                    leave={leave}
                  />
                </section>
                {page === "Today" && <Daily {...props} />}
              </div>
            )}
            {page === "Calendar" && (
              <Calendar
                {...props}
                put={putOutsidePane}
                menuButton={menuButton}
              />
            )}
            {page === "Focus" && <Focus {...props} remove={remove} />}
            {page === "Food" && (
              <Food key={turns("food")} {...props} guard={guard} />
            )}
            {page === "Workout" && (
              <Workout key={turns("workout")} {...props} guard={guard} />
            )}
            {page === "Insights" && (
              <Insights {...props} listChange={listChange} />
            )}
            {page === "Habits" && (
              <Habits
                key={habitTarget?.key}
                initialId={habitTarget?.id}
                menuButton={menuButton}
                {...props}
              />
            )}
            {page === "Settings" && (
              <Settings
                calendarId={calendarId}
                {...props}
                guard={guard}
                put={(x) => put(x, true)}
                smartLists={smartLists}
                changeSmart={(next, text, undo, via) =>
                  void changeSmartLists(next, text, undo, via)
                }
                openSmart={(id, editing) => openSmart(id, editing)}
                newList={() => {
                  setListsOpen(true);
                  create(true);
                  go("Tasks");
                }}
                openLimits={() => {
                  leave(() => {
                    navigate("Spending");
                    setLimitsFirst(true);
                  });
                }}
              />
            )}
            {page === "Journal" && (
              <Writing
                details={writing ? editorView : null}
                active={writing && "id" in editor ? editor.id : undefined}
                key={page}
                {...props}
              />
            )}
          </main>
          {searching && (
            <WorkspaceSearch
              items={items}
              lists={lists}
              close={() => setSearching(false)}
              select={(target) => {
                setSearching(false);
                open(false);
                if (typeof target === "string") go("Tasks", target);
                else if (target.kind === "habit")
                  leave(() => {
                    navigate("Habits");
                    setHabitTarget({
                      id: target.id,
                      key: (habitTarget?.key ?? 0) + 1,
                    });
                  });
                else
                  inspect(target, () => {
                    if (target.kind === "task")
                      navigate("Tasks", target.data.list);
                  });
              }}
            />
          )}
          {quick && (
            <QuickDialog
              {...props}
              page={page}
              list={selected}
              close={() => setQuick(false)}
            />
          )}
          {quickExpense && (
            <QuickExpense
              items={items}
              put={(x) => put(x, true)}
              announce={announce}
              draft={expenseDraft}
              close={() => setQuickExpense(false)}
            />
          )}
          {!writing && editorView}
          <div className="alerts">
            {deleted.map((x) => (
              <Alert key={x.id} dismiss={() => dismissUndo(x)}>
                Deleted “{x.title}”{" "}
                <button
                  type="button"
                  className="mint"
                  onClick={(e) => void undo(x, e.currentTarget)}
                >
                  Undo
                </button>
              </Alert>
            ))}
            {smartUndo && (
              <Alert dismiss={() => setSmartUndo(undefined)}>
                {smartUndo.text}{" "}
                <button
                  type="button"
                  className="mint"
                  onClick={() => void undoSmart()}
                >
                  Undo
                </button>
              </Alert>
            )}
            {added && (
              <Alert key={added.item.id} dismiss={() => setAdded(undefined)}>
                Added “{added.item.title}”{added.detail && " · " + added.detail}{" "}
                <button
                  type="button"
                  className="mint"
                  onClick={(e) => void undoAdd(e.currentTarget)}
                >
                  Undo
                </button>
              </Alert>
            )}
            {message && (
              <Alert
                key={message.text}
                error={message.error}
                dismiss={() => notify(undefined)}
              >
                {message.text}
              </Alert>
            )}
          </div>
        </div>
      </ListEmojis.Provider>
    </CalendarProvider>
  );
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);

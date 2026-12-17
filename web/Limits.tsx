import { useId, useState, type ReactNode } from "react";
import { ChevronLeft, Plus, Tag, Trash2, X } from "lucide-react";
import type { Draft, ExpenseCategory, Item } from "./model";
import { DateTimePicker } from "./DateTimePicker";
import { Dropdown } from "./Dropdown";
import { useCalendar } from "./CalendarContext";
import { EmojiPicker } from "./EmojiPicker";
import { useConfirm } from "./Feedback";
import { NewGroupForm } from "./NewGroupForm";
import {
  buyingGroups,
  categoriesOf,
  groupCategory,
  keywordsOf,
  limitState,
  defaultSpendingReminder,
  otherCategory,
  spendingReminderOf,
  type Row,
} from "./expenseData";
import type { SettingsWrite } from "./useSettingsWrite";
import { money, parsePrice } from "./purchases";
import "./BuyingList.css";
import "./Expenses.css";

type Props = {
  items: Item[];
  today: string;
  rows: Row[];
  categories: ExpenseCategory[];
  prefs: Item | Draft;
  settings: SettingsWrite;
  help: (text: string, error?: boolean) => void;
  menuButton: ReactNode;
  back: () => void;
  backLabel?: string;
};
type Patch = Partial<ExpenseCategory>;
type Change = Patch | ((current: ExpenseCategory) => Patch);
const decimal = (cents?: number) =>
  !cents ? "" : cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100);
const labels = { near: "Near limit", over: "Over limit" } as const;
const same = (a: string, b: string) =>
  a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

export function Limits({
  items,
  today,
  rows,
  categories,
  prefs,
  settings: { write, busy },
  help,
  menuButton,
  back,
  backLabel = "Expenses",
}: Props) {
  const [creating, create] = useState(false),
    [name, setName] = useState("");
  const cal = useCalendar();
  const month = cal.monthKey(today);
  const reminder = spendingReminderOf(prefs.data);
  const mapping = prefs.data.groupCategories;
  const groups = buyingGroups(items, prefs.data.buyingGroups);
  const resolved = (g: string) => groupCategory(g, categories, mapping);
  const uses = (c: string) =>
    items.filter((x) => x.kind === "expense" && x.data.category === c).length +
    groups.filter((g) => resolved(g) === c).length;
  const orphans = [
    ...new Set(
      rows
        .map((r) => r.category)
        .filter((c) => !categories.some((k) => k.name === c)),
    ),
  ];
  const change = (edit: (categories: ExpenseCategory[]) => ExpenseCategory[]) =>
    write((data) => ({
      expenseCategories: edit(categoriesOf(data.expenseCategories)),
    }));
  const update = (target: string, how: Change) =>
    change((all) =>
      all.map((c) => {
        if (c.name !== target) return c;
        const next = { ...c, ...(typeof how === "function" ? how(c) : how) };
        for (const key of ["icon", "limit"] as const)
          if (!next[key]) delete next[key];
        return next;
      }),
    );
  async function add() {
    const label = name.trim();
    if (categories.some((c) => same(c.name, label))) {
      help("Choose a new category name.", true);
      return;
    }
    if (await change((all) => [...all, { name: label }])) {
      setName("");
      create(false);
    }
  }
  return (
    <div className="buyPage">
      <section className="buyMain">
        <div className="buyHeader">
          {menuButton}
          <Tag />
          <h1>Limits</h1>
          <button onClick={back}>
            <ChevronLeft />
            <span>{backLabel}</span>
          </button>
          <button
            className="primary"
            disabled={busy}
            onClick={() => create(true)}
          >
            <Plus />
            <span>New category</span>
          </button>
        </div>
        <p className="limitsLead">
          A monthly limit is optional and only informs you. Nothing is blocked
          when a category goes over.
        </p>
        <div className="limitsGroup limitsReminder">
          <label className="flex">
            <input
              type="checkbox"
              disabled={busy}
              checked={!!reminder}
              onChange={(e) => {
                const on = e.target.checked;
                void write(() => ({
                  spendingReminder: on ? defaultSpendingReminder : "",
                }));
              }}
            />
            Evening reminder
          </label>
          {reminder && (
            <DateTimePicker
              kind="time"
              label="Evening reminder time"
              value={reminder}
              onChange={(v) => v && void write(() => ({ spendingReminder: v }))}
            />
          )}
        </div>
        {creating && (
          <NewGroupForm
            className="limitsNew"
            label="Category name"
            value={name}
            set={setName}
            busy={busy}
            submit={() => void add()}
            cancel={() => {
              setName("");
              create(false);
            }}
          />
        )}
        {orphans.length > 0 && (
          <section aria-label="Categories not in your list">
            <h2 className="limitsSub">Not in your categories</h2>
            <p className="limitsLead">
              Expenses use these names. Add one to give it a limit and keywords.
            </p>
            {orphans.map((o) => (
              <div className="limitsGroup" key={o}>
                <span dir="auto">{o}</span>
                <button
                  aria-label={"Add " + o + " to categories"}
                  disabled={busy}
                  onClick={() => void change((all) => [...all, { name: o }])}
                >
                  <Plus />
                  <span>Add to categories</span>
                </button>
              </div>
            ))}
          </section>
        )}
        {categories.map((c) => (
          <CategoryRow
            key={c.name}
            category={c}
            others={categories.filter((k) => k !== c).map((k) => k.name)}
            monthLabel={cal.monthLabel(month)}
            month={month}
            status={limitState(rows, c, month, cal)}
            used={uses(c.name)}
            deletable={categories.length > 1}
            busy={busy}
            update={(how) => update(c.name, how)}
            remove={() =>
              void change((all) => all.filter((k) => k.name !== c.name))
            }
          />
        ))}
        <h2 className="limitsSub">Buying list groups</h2>
        <p className="limitsLead">
          Purchases from each group count in this category.
        </p>
        {groups.map((g) => (
          <div className="limitsGroup" key={g}>
            <span>{g}</span>
            <Dropdown
              label={"Category for " + g}
              value={resolved(g)}
              disabled={busy}
              options={categories.map((c) => ({
                value: c.name,
                label: c.name,
                icon: <span aria-hidden="true">{c.icon || "🏷️"}</span>,
              }))}
              onChange={(value) =>
                void write((data) => ({
                  groupCategories: { ...data.groupCategories, [g]: value },
                }))
              }
            />
          </div>
        ))}
      </section>
    </div>
  );
}

function CategoryRow({
  category: c,
  others,
  month,
  monthLabel,
  status,
  used,
  deletable,
  busy,
  update,
  remove,
}: {
  category: ExpenseCategory;
  others: string[];
  month: string;
  monthLabel: string;
  status: ReturnType<typeof limitState>;
  used: number;
  deletable: boolean;
  busy: boolean;
  update: (how: Change) => Promise<boolean>;
  remove: () => void;
}) {
  const [limit, setLimit] = useState(decimal(c.limit)),
    [warn, setWarn] = useState(String(c.warnAt ?? 80)),
    [word, setWord] = useState(""),
    [label, setLabel] = useState(c.name);
  const ask = useConfirm(),
    limitId = useId(),
    warnId = useId(),
    nameId = useId();
  const keywords = keywordsOf(c);
  const locked = used > 0 || c.name === otherCategory;
  const cents = limit.trim() ? parsePrice(limit) : undefined;
  const bad = limit.trim() !== "" && !cents;
  const warnValue = Number(warn);
  const badWarn =
    !Number.isInteger(warnValue) || warnValue < 1 || warnValue > 100;
  const badName =
    !label.trim() ||
    label.trim().length > 80 ||
    others.some((o) => same(o, label));
  const percent = status.limit
    ? Math.round((status.spent * 100) / status.limit)
    : 0;
  function commit() {
    if (bad || badWarn) return;
    const patch: Patch = {};
    if (cents !== c.limit) patch.limit = cents;
    if (c.limit && warnValue !== (c.warnAt ?? 80)) patch.warnAt = warnValue;
    if (Object.keys(patch).length) void update(patch);
  }
  function rename() {
    const next = label.trim();
    if (!badName && next !== c.name) void update({ name: next });
  }
  function addWord() {
    const text = word.trim();
    if (!text || text.length > 40) return;
    void update((current) => {
      const all = keywordsOf(current);
      return all.length >= 100 ||
        all.some((k) => k.toLocaleLowerCase() === text.toLocaleLowerCase())
        ? {}
        : { keywords: [...all, text] };
    }).then((ok) => ok && setWord(""));
  }
  return (
    <section className="limitsRow" aria-label={c.name}>
      <div className="limitsMain">
        <EmojiPicker
          label={"Icon for " + c.name}
          value={c.icon}
          fallback={<span aria-hidden="true">🏷️</span>}
          disabled={busy}
          onChange={(icon) => void update({ icon })}
        />
        {locked ? (
          <>
            <b dir="auto">{c.name}</b>
            <small>
              {c.name === otherCategory && !used
                ? "Fallback category, cannot be renamed"
                : "In use, cannot be renamed"}
            </small>
          </>
        ) : (
          <form
            className="limitsName"
            onSubmit={(e) => {
              e.preventDefault();
              rename();
            }}
          >
            <input
              dir="auto"
              maxLength={80}
              aria-label={"Name of " + c.name}
              aria-invalid={badName}
              aria-describedby={badName ? nameId : undefined}
              disabled={busy}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onBlur={rename}
            />
            <button hidden tabIndex={-1} />
          </form>
        )}
        <form
          className="limitsFields"
          onSubmit={(e) => {
            e.preventDefault();
            commit();
          }}
        >
          <label>
            <span>Monthly limit</span>
            <input
              inputMode="decimal"
              autoComplete="off"
              placeholder="No limit"
              aria-label={"Monthly limit for " + c.name}
              aria-invalid={bad}
              aria-describedby={bad ? limitId : undefined}
              disabled={busy}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              onBlur={commit}
            />
          </label>
          <label>
            <span>Warn at %</span>
            <input
              type="number"
              min={1}
              max={100}
              step={1}
              disabled={busy || !c.limit}
              aria-label={"Warn at percent for " + c.name}
              aria-invalid={badWarn}
              aria-describedby={badWarn ? warnId : undefined}
              value={warn}
              onChange={(e) => setWarn(e.target.value)}
              onBlur={commit}
            />
          </label>
          <button hidden tabIndex={-1} />
        </form>
        {!locked && deletable && (
          <button
            aria-label={"Delete category " + c.name}
            disabled={busy}
            onClick={() =>
              ask({
                action: "Delete",
                title: "Delete this category?",
                description:
                  "“" +
                  c.name +
                  "” will be removed from your categories. No expenses use it.",
                accept: remove,
              })
            }
          >
            <Trash2 />
          </button>
        )}
      </div>
      {badName && (
        <small id={nameId} className="danger">
          Enter a name of up to 80 characters that no other category uses.
        </small>
      )}
      {bad && (
        <small id={limitId} className="danger">
          Enter an amount, or leave blank for no limit.
        </small>
      )}
      {badWarn && (
        <small id={warnId} className="danger">
          Enter a whole number from 1 to 100.
        </small>
      )}
      <div className={"limitsSpent " + status.state}>
        <span>
          {monthLabel}: {money(status.spent)}
          {status.limit
            ? " of " + money(status.limit) + " · " + percent + "%"
            : " · No limit"}
          {(status.state === "near" || status.state === "over") && (
            <b> · {labels[status.state]}</b>
          )}
        </span>
        {status.limit ? (
          <progress
            aria-label={
              "Spent against the limit for " + c.name + " in " + month
            }
            value={Math.min(status.spent, status.limit)}
            max={status.limit}
          />
        ) : null}
      </div>
      <div
        className="limitsWords"
        role="group"
        aria-label={"Keywords for " + c.name}
      >
        {keywords.map((k) => (
          <span key={k}>
            <bdi>{k}</bdi>
            <button
              aria-label={"Remove keyword " + k + " from " + c.name}
              disabled={busy}
              onClick={() =>
                void update((current) => ({
                  keywords: keywordsOf(current).filter((x) => x !== k),
                }))
              }
            >
              <X />
            </button>
          </span>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addWord();
          }}
        >
          <input
            dir="auto"
            maxLength={40}
            autoComplete="off"
            placeholder="Add keyword"
            aria-label={"Add keyword to " + c.name}
            disabled={busy}
            value={word}
            onChange={(e) => setWord(e.target.value)}
          />
        </form>
      </div>
    </section>
  );
}

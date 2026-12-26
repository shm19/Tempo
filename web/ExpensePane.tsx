import { useId, useLayoutEffect, useState } from "react";
import {
  CalendarDays,
  Check,
  Hash,
  Minus,
  Plus,
  ReceiptText,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useAutosave, type Proceed, type SaveGuard } from "./Autosave";
import { upload, UploadInterrupted } from "./api";
import { DateTimePicker } from "./DateTimePicker";
import { Dropdown } from "./Dropdown";
import { Alert, useConfirm } from "./Feedback";
import { Media, type AttachmentValue } from "./Media";
import type { ExpenseCategory, Item } from "./model";
import {
  categoryIcon,
  maxItems,
  priceEach,
  type Expense,
} from "./expenseData";
import { latinDigits, money, parsePrice } from "./purchases";
import "./OrderPane.css";
import "./Expenses.css";

export type ExpenseDraft = Omit<Expense, "id" | "version"> &
  Partial<Pick<Expense, "id" | "version">>;
type Props = {
  expense: ExpenseDraft;
  categories: ExpenseCategory[];
  today: string;
  save: (x: ExpenseDraft) => Promise<Expense>;
  remove: (x: Expense) => Promise<void>;
  close: () => void;
  guard: SaveGuard;
};
const decimal = (cents: number) =>
  !cents ? "" : cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100);

export function ExpensePane({
  expense,
  categories,
  today,
  save,
  remove,
  close,
  guard,
}: Props) {
  const fresh = !expense.id;
  const [draft, set] = useState(() => ({
    title: expense.title,
    date: expense.date,
    category: expense.data.category,
    note: expense.data.note ?? "",
    amount: decimal(expense.data.amount),
    qty: String(expense.data.qty ?? 1),
    media: (expense.data.media ?? []) as AttachmentValue[],
  }));
  const [recording, record] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [uploads] = useState(() => new WeakMap<Blob, number>());
  const ask = useConfirm();
  const errorId = useId();
  const cents = parsePrice(draft.amount);
  const qty = Number(draft.qty || 1);
  const problem = !cents
    ? "Enter the amount spent."
    : qty < 1 || qty > maxItems
      ? "Enter a number of items from 1 to " + maxItems + "."
      : "";
  const change = (values: Partial<typeof draft>) =>
    set((prev) => ({ ...prev, ...values }));
  async function write(previous?: Item) {
    const media: number[] = [];
    for (const file of draft.media) {
      if (typeof file === "number") {
        media.push(file);
        continue;
      }
      let id = uploads.get(file);
      if (id === undefined) {
        try {
          id = await upload(file);
        } catch (e) {
          if (e instanceof TypeError)
            throw new UploadInterrupted(
              "Upload interrupted. Keep this tab open and retry when connected.",
            );
          throw e;
        }
        uploads.set(file, id);
      }
      media.push(id);
    }
    return save({
      ...expense,
      ...(previous ? { id: previous.id, version: previous.version } : {}),
      title: draft.title.trim() || draft.category,
      date: draft.date,
      data: {
        amount: cents ?? 0,
        category: draft.category,
        ...(qty > 1 ? { qty } : {}),
        ...(draft.note.trim() ? { note: draft.note } : {}),
        ...(media.length ? { media } : {}),
      },
    });
  }
  const auto = useAutosave({
    initial: fresh ? undefined : (expense as Expense),
    revision: draft,
    blocked: fresh || recording,
    validate: () => problem,
    write,
  });
  const [pristine] = useState(draft);
  function leave(next: Proceed) {
    if (busy) return;
    if (!fresh) void auto.flush(next);
    else if (draft !== pristine)
      ask({
        action: "Discard",
        title: "Discard unsaved changes?",
        description: "Your unfinished entry will be lost.",
        accept: next,
      });
    else next();
  }
  useLayoutEffect(() => {
    guard.current = leave;
    return () => {
      guard.current = null;
    };
  });
  async function action(run: () => Promise<unknown>) {
    wait(true);
    fail("");
    try {
      await run();
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e));
    } finally {
      wait(false);
    }
  }
  const options = [
    ...new Set([...categories.map((c) => c.name), draft.category]),
  ].map((name) => ({
    value: name,
    label: name,
    icon: <span aria-hidden="true">{categoryIcon(categories, name)}</span>,
  }));
  const invalid = !!problem && (!fresh || !!draft.amount);
  return (
    <section className="orderPane" aria-label="Expense details">
      <div className="orderLine orderHead">
        <ReceiptText />
        <b>{fresh ? "New expense" : "Expense details"}</b>
        <button
          className="iconButton"
          aria-label="Close details"
          onClick={() => leave(close)}
        >
          <X />
        </button>
      </div>
      {error && <Alert error>{error}</Alert>}
      {!fresh && auto.indicator(close)}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (fresh && !problem) void action(() => write());
        }}
      >
        <fieldset disabled={busy}>
          <label className="expenseAmount">
            <input
              aria-label="Amount"
              inputMode="decimal"
              aria-invalid={invalid}
              aria-describedby={invalid ? errorId : undefined}
              autoComplete="off"
              placeholder="0"
              autoFocus={fresh}
              value={draft.amount}
              onChange={(e) => change({ amount: e.target.value })}
            />
          </label>
          <div className="orderLine orderTitle">
            <span className="buyArt">
              {categoryIcon(categories, draft.category)}
            </span>
            <div>
              <input
                aria-label="Description"
                placeholder="What was it for?"
                maxLength={120}
                value={draft.title}
                onChange={(e) => change({ title: e.target.value })}
              />
            </div>
          </div>
          <div className="orderFields">
            <div className="orderLine">
              <span>
                <Hash />
                Items
                {!!cents && !problem && qty > 1 && (
                  <small>{priceEach(cents, qty)} each</small>
                )}
              </span>
              <div className="orderQty">
                <button
                  type="button"
                  aria-label="Fewer items"
                  disabled={qty <= 1}
                  onClick={() => change({ qty: String(qty - 1) })}
                >
                  <Minus />
                </button>
                <input
                  aria-label="Number of items"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={3}
                  value={draft.qty}
                  onChange={(e) => {
                    const next = latinDigits(e.target.value);
                    if (/^\d*$/.test(next)) change({ qty: next });
                  }}
                />
                <button
                  type="button"
                  aria-label="More items"
                  disabled={qty >= maxItems}
                  onClick={() => change({ qty: String(qty + 1) })}
                >
                  <Plus />
                </button>
              </div>
            </div>
            <div className="orderLine">
              <span>
                <CalendarDays />
                Date
              </span>
              <DateTimePicker
                kind="date"
                label="Date"
                max={today}
                value={draft.date}
                onChange={(date) => date && change({ date })}
              />
            </div>
            <div className="orderLine">
              <span>
                <Tag />
                Category
              </span>
              <Dropdown
                label="Category"
                value={draft.category}
                options={options}
                onChange={(category) => change({ category })}
              />
            </div>
          </div>
          <label className="expenseNote">
            <b>Note</b>
            <textarea
              aria-label="Note"
              placeholder="Add a note…"
              rows={3}
              value={draft.note}
              onChange={(e) => change({ note: e.target.value })}
            />
          </label>
          <div>
            <b>Receipt</b>
            <Media
              values={draft.media}
              change={(media) => change({ media })}
              busy={record}
            />
          </div>
          {invalid && (
            <small id={errorId} className="danger">
              {problem}
            </small>
          )}
          <div className="orderActions">
            {fresh ? (
              <button
                type="submit"
                className="primary"
                disabled={!!problem || recording}
              >
                <Plus /> Save expense
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="primary"
                  onClick={() => leave(close)}
                >
                  <Check /> Done
                </button>
                <button
                  type="button"
                  aria-label="Delete expense"
                  className="danger"
                  onClick={() =>
                    ask({
                      action: "Delete",
                      title: "Delete this expense?",
                      description:
                        "“" +
                        (draft.title.trim() || draft.category) +
                        "” (" +
                        money(cents ?? expense.data.amount) +
                        ") will be deleted. You can undo this for 10 seconds.",
                      accept: () =>
                        void auto.flush(
                          (saved) =>
                            void action(async () => {
                              await remove({
                                ...(expense as Expense),
                                version: saved?.version ?? expense.version,
                              });
                              close();
                            }),
                        ),
                    })
                  }
                >
                  <Trash2 />
                </button>
              </>
            )}
          </div>
        </fieldset>
      </form>
    </section>
  );
}

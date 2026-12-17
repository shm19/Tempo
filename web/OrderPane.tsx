import { useCalendar } from "./CalendarContext";
import { useLayoutEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronRight,
  Flag,
  Hash,
  Minus,
  Pencil,
  Plus,
  ReceiptText,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useAutosave, type Proceed, type SaveGuard } from "./Autosave";
import { DateTimePicker } from "./DateTimePicker";
import { Dropdown } from "./Dropdown";
import { EmojiPicker } from "./EmojiPicker";
import { Alert, useConfirm } from "./Feedback";
import { Priority } from "./Priority";
import {
  bought,
  money,
  parsePrice,
  productIcon,
  remaining,
  spent,
  type Order,
  type Payment,
} from "./purchases";
import { NewCategoryForm } from "./NewCategoryForm";
import { categoryIcon } from "./expenseData";
import type { ExpenseCategory } from "./model";
import "./OrderPane.css";

type Props = {
  order: Order;
  today: string;
  categories: ExpenseCategory[];
  save: (o: Order) => Promise<Order>;
  remove: (o: Order) => Promise<void>;
  close: () => void;
  insights: () => void;
  paymentIndex?: number;
  addCategory?: (name: string) => Promise<boolean>;
  guard?: SaveGuard;
  hasHistory?: boolean;
  change?: () => void;
};
function Description({
  value,
  change,
}: {
  value: string;
  change: (s: string) => void;
}) {
  const [editing, edit] = useState(false);
  return (
    <div className="orderDescription">
      <div className="orderLine">
        <b>Description</b>
        <button aria-label="Edit description" onClick={() => edit(true)}>
          <Pencil />
        </button>
      </div>
      {editing ? (
        <textarea
          aria-label="Description"
          placeholder="Notes and links…"
          value={value}
          rows={4}
          autoFocus
          onBlur={() => edit(false)}
          onChange={(e) => change(e.target.value)}
        />
      ) : (
        <div
          className="orderNote"
          tabIndex={0}
          role="button"
          aria-label="Description"
          onClick={(e) => {
            if (!(e.target instanceof HTMLAnchorElement)) edit(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.target === e.currentTarget) edit(true);
          }}
        >
          {value ? (
            value.split(/(https?:[/][/][^\s<>]+)/gi).map((part, i) =>
              i % 2 ? (
                <a
                  href={part}
                  target="_blank"
                  rel="noopener noreferrer"
                  key={i}
                >
                  {part}
                </a>
              ) : (
                part
              ),
            )
          ) : (
            <small>Add a description or paste a link…</small>
          )}
        </div>
      )}
    </div>
  );
}
function Progress({ order }: { order: Order }) {
  const { quantity, estimate } = order.data,
    n = bought(order),
    left = remaining(order);
  return (
    <div className="orderProgress">
      <div className="orderLine">
        <b>
          {n} of {quantity} bought
        </b>
        <small>{left} left</small>
      </div>
      <div className="orderMeter">
        {quantity <= 24 ? (
          Array.from({ length: quantity }, (_, i) => (
            <i key={i} className={i < n ? "filled" : ""} />
          ))
        ) : (
          <progress value={n} max={quantity} />
        )}
      </div>
      <div className="orderPair">
        <div>
          <small>Spent</small>
          <strong>{money(spent(order))}</strong>
        </div>
        <div>
          <small>Est. remaining</small>
          <strong>
            {!left
              ? "0"
              : estimate === undefined
                ? "—"
                : money(estimate * left)}
          </strong>
        </div>
      </div>
    </div>
  );
}
const decimal = (value?: number) =>
  value === undefined
    ? ""
    : value % 100
      ? (value / 100).toFixed(2)
      : String(value / 100);
function PaymentEditor({
  order,
  index,
  today,
  commit,
  close,
  mark,
}: {
  order: Order;
  index: number;
  today: string;
  commit: (p?: Payment) => void;
  close: () => void;
  mark: () => void;
}) {
  const prior = order.data.payments[index];
  const [qty, setQty] = useState(String(prior?.qty ?? 1)),
    [price, setPrice] = useState(decimal(prior?.unit ?? order.data.estimate)),
    [date, setDate] = useState(prior?.date ?? today);
  const limit = remaining(order) + (prior?.qty || 0),
    unit = parsePrice(price),
    count = Number(qty);
  const valid =
    Number.isInteger(count) &&
    count >= 1 &&
    count <= limit &&
    unit !== undefined &&
    date &&
    date <= today;
  const ask = useConfirm();
  const ref = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    ref.current?.scrollIntoView?.({ block: "nearest" });
  }, []);
  return (
    <form
      ref={ref}
      className="orderPayment"
      onChange={mark}
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && unit !== undefined) commit({ date, qty: count, unit });
      }}
    >
      <div className="orderLine">
        <b>{prior ? "Edit purchase" : "Add purchase"}</b>
        <button type="button" aria-label="Cancel payment" onClick={close}>
          <X />
        </button>
      </div>
      <div className="orderPair">
        <label>
          Quantity
          <input
            aria-label="Quantity purchased"
            type="number"
            min={1}
            max={limit}
            required
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
        <label>
          Paid per unit
          <input
            inputMode="decimal"
            required
            placeholder="Required"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
      </div>
      <div className="orderLine">
        <DateTimePicker
          kind="date"
          label="Purchase date"
          max={today}
          value={date}
          onChange={(day) => {
            mark();
            setDate(day);
          }}
        />
        <strong>
          {valid && unit !== undefined ? "Total " + money(count * unit) : ""}
        </strong>
      </div>
      <div className="orderActions">
        {prior && (
          <button
            type="button"
            className="danger"
            onClick={() =>
              ask({
                action: "Delete",
                title: "Delete this purchase?",
                description:
                  "The payment will be removed from spending and its units will return to the buying list.",
                accept: () => commit(),
              })
            }
          >
            Remove
          </button>
        )}
        <button type="submit" className="primary" disabled={!valid}>
          {prior ? "Update purchase" : "Record purchase"}
        </button>
      </div>
    </form>
  );
}
export function OrderPane({
  order,
  today,
  categories,
  save,
  remove,
  close,
  insights,
  paymentIndex,
  addCategory,
  guard,
  hasHistory = false,
  change = () => {},
}: Props) {
  const { displayDate } = useCalendar();
  const [draft, set] = useState(() => ({
    order,
    price: decimal(order.data.estimate),
    qty: String(order.data.quantity),
  }));
  const [index, pay] = useState(paymentIndex);
  const [paymentDirty, mark] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [category, newCategory] = useState<string>();
  const [iconEdit, showIcon] = useState(false);
  const [custom, setCustom] = useState("");
  const ask = useConfirm();
  const fresh = !order.id;
  const x = draft.order,
    d = x.data;
  const n = bought(x),
    min = Math.max(n, 1);
  const quantity = Number(draft.qty),
    estimate = parsePrice(draft.price);
  const problem = !x.title.trim()
    ? "Enter an item name."
    : !Number.isInteger(quantity) || quantity < min || quantity > 99999
      ? "Choose a quantity between " + min + " and 99,999."
      : draft.price.trim() && estimate === undefined
        ? "Enter a valid unit price."
        : "";
  const latest: Order = {
    ...x,
    title: x.title.trim(),
    data: { ...d, quantity, estimate },
  };
  function update(values: Partial<typeof d>) {
    set((prev) => ({
      ...prev,
      order: { ...prev.order, data: { ...prev.order.data, ...values } },
    }));
  }
  const auto = useAutosave({
    initial: order,
    revision: draft,
    blocked: fresh,
    validate: () => problem,
    write: (previous) => save({ ...latest, version: previous?.version }),
  });
  function leave(next: Proceed) {
    if (busy) return;
    const proceed = () => (fresh ? next() : void auto.flush(next));
    if (
      paymentDirty ||
      (fresh && x !== order) ||
      category?.trim() ||
      custom.trim() ||
      (fresh &&
        (draft.qty !== String(order.data.quantity) ||
          draft.price !== decimal(order.data.estimate)))
    )
      ask({
        action: "Discard",
        title: "Discard unsaved changes?",
        description: "Your unfinished entry will be lost.",
        accept: proceed,
      });
    else proceed();
  }
  useLayoutEffect(() => {
    if (guard) guard.current = leave;
    return () => {
      if (guard) guard.current = null;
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
  function changePayment(payment?: Payment) {
    if (index === undefined) return;
    const payments = [...d.payments];
    if (!payment) payments.splice(index, 1);
    else if (index < 0) payments.push(payment);
    else payments[index] = payment;
    set({
      ...draft,
      order: { ...x, data: { ...d, payments } },
      price: draft.price.trim() || decimal(payment?.unit),
    });
    pay(undefined);
    mark(false);
  }
  const priorPayments = useRef(d.payments);
  useLayoutEffect(() => {
    if (priorPayments.current !== d.payments) {
      priorPayments.current = d.payments;
      void auto.flush();
    }
  }, [d.payments, auto]);
  function changeQty(q: string) {
    set({ ...draft, qty: q });
  }
  const submitCategory = () =>
    void action(async () => {
      const name = category?.trim();
      if (!name || !addCategory || !(await addCategory(name))) return;
      newCategory(undefined);
      update({ category: name });
    });
  return (
    <section className="orderPane" aria-label="Purchase details">
      <div className="orderLine orderHead">
        <ShoppingBag />
        <b>{fresh ? "New purchase" : "Purchase details"}</b>
        <button aria-label="Close details" onClick={() => leave(close)}>
          <X />
        </button>
      </div>
      {error && <Alert error>{error}</Alert>}
      {!fresh && auto.indicator(close)}
      <fieldset disabled={busy}>
        <div className="orderLine orderTitle">
          <EmojiPicker
            label="Choose icon"
            value={d.icon}
            fallback={
              <span>
                {productIcon({ ...x, data: { ...d, icon: undefined } })}
              </span>
            }
            onChange={(icon) => update({ icon: icon || undefined })}
          />
          <button
            aria-label="Paste custom icon"
            className="orderCustom"
            onClick={() => showIcon(!iconEdit)}
          >
            <Pencil />
          </button>
          <div>
            <input
              aria-label="Item name"
              readOnly={fresh && hasHistory}
              autoFocus={fresh && !hasHistory}
              placeholder="Item name"
              maxLength={80}
              value={x.title}
              onChange={(e) =>
                set({ ...draft, order: { ...x, title: e.target.value } })
              }
            />
            <small>{d.category}</small>
          </div>
        </div>
        {iconEdit && (
          <form
            className="orderLine"
            onSubmit={(e) => {
              e.preventDefault();
              const icon = Array.from(
                new Intl.Segmenter().segment(custom.trim()),
              )[0]?.segment;
              if (icon) update({ icon });
              showIcon(false);
              setCustom("");
            }}
          >
            <input
              aria-label="Custom icon"
              placeholder="Paste an emoji"
              value={custom}
              maxLength={24}
              autoFocus
              onChange={(e) => setCustom(e.target.value)}
            />
            <button aria-label="Apply icon">
              <Check />
            </button>
          </form>
        )}
        <Progress
          order={{
            ...latest,
            data: {
              ...latest.data,
              quantity:
                quantity >= min &&
                quantity <= 99999 &&
                Number.isInteger(quantity)
                  ? quantity
                  : d.quantity,
            },
          }}
        />
        <div className="orderFields">
          <div className="orderLine">
            <span>
              <Hash />
              Quantity
            </span>
            <div className="orderQty">
              <button
                aria-label="Decrease target"
                disabled={quantity <= min}
                onClick={() => changeQty(String(quantity - 1))}
              >
                <Minus />
              </button>
              <input
                aria-label="Target quantity"
                inputMode="numeric"
                value={draft.qty}
                maxLength={5}
                onChange={(e) => {
                  if (/^\d*$/.test(e.target.value)) changeQty(e.target.value);
                }}
              />
              <button
                aria-label="Increase target"
                disabled={quantity >= 99999}
                onClick={() => changeQty(String(quantity + 1))}
              >
                <Plus />
              </button>
            </div>
          </div>
          <label className="orderLine">
            <span>
              <Tag />
              Est. unit price
            </span>
            <input
              aria-label="Est. unit price"
              inputMode="decimal"
              value={draft.price}
              placeholder="Add price"
              onChange={(e) => set({ ...draft, price: e.target.value })}
            />
          </label>
          <div className="orderLine">
            <span>
              <CalendarDays />
              Due date
            </span>
            <DateTimePicker
              kind="date"
              label="Due date"
              value={d.due || ""}
              clearable
              onChange={(due) => update({ due: due || undefined })}
            />
          </div>
          <div className="orderLine">
            <span>
              <Flag />
              Priority
            </span>
            <Priority
              value={d.priority}
              change={(priority) => update({ priority })}
            />
          </div>
          <div className="orderLine">
            <span>
              <Tag />
              Category
            </span>
            <Dropdown
              label="Category"
              value={d.category}
              options={[
                ...Array.from(
                  new Set([...categories.map((c) => c.name), d.category]),
                ).map((label) => ({
                  label,
                  value: label,
                  icon: (
                    <span aria-hidden="true">
                      {categoryIcon(categories, label)}
                    </span>
                  ),
                })),
                ...(addCategory
                  ? [{ label: "New category", value: "", icon: <Plus /> }]
                  : []),
              ]}
              onChange={(name) =>
                name ? update({ category: name }) : newCategory("")
              }
            />
          </div>
          {category !== undefined && (
            <NewCategoryForm
              className="orderLine"
              value={category}
              set={newCategory}
              busy={busy}
              submit={submitCategory}
              cancel={() => newCategory(undefined)}
            />
          )}
        </div>
        <Description value={d.body || ""} change={(body) => update({ body })} />
        {hasHistory &&
          !d.payments.length &&
          (fresh ? (
            <div className="orderLine">
              <small className="mint">
                <Check /> Linked to {order.title}
              </small>
              <button onClick={() => leave(change)}>Change</button>
            </div>
          ) : (
            <button className="mint" onClick={() => leave(insights)}>
              <ChartNoAxesCombined /> All purchases in Insights
            </button>
          ))}
        {!!d.payments.length && (
          <div>
            <div className="orderLine">
              <b>This order</b>
              <button className="mint" onClick={() => leave(insights)}>
                <ChartNoAxesCombined /> Insights
              </button>
            </div>
            {d.payments
              .map((p, i) => ({ ...p, i }))
              .sort((a, b) => b.date.localeCompare(a.date) || b.i - a.i)
              .map(({ date, qty, unit, i }) => (
                <button
                  className="orderEvent"
                  key={i}
                  disabled={index !== undefined}
                  onClick={() => pay(i)}
                >
                  <ReceiptText />
                  {displayDate(date, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                  <small>
                    {qty} × {money(unit)}
                  </small>
                  <b>{money(unit * qty)}</b>
                  <ChevronRight />
                </button>
              ))}
          </div>
        )}
        {problem && (!fresh || !!x.title) && (
          <small className="danger">{problem}</small>
        )}
        {index !== undefined ? (
          <PaymentEditor
            order={{
              ...latest,
              data: {
                ...latest.data,
                quantity: problem ? d.quantity : quantity,
              },
            }}
            today={today}
            index={index}
            mark={() => mark(true)}
            close={() => {
              pay(undefined);
              mark(false);
            }}
            commit={changePayment}
          />
        ) : (
          <div className="orderActions">
            {fresh ? (
              <button
                className="primary"
                disabled={!!problem}
                onClick={() => void action(() => save(latest))}
              >
                <Plus /> Add purchase
              </button>
            ) : (
              <>
                {remaining(latest) > 0 ? (
                  <button
                    className="primary"
                    disabled={!!problem}
                    onClick={() => pay(-1)}
                  >
                    <Plus /> Add purchase
                  </button>
                ) : (
                  <button className="primary" onClick={() => leave(insights)}>
                    <Check /> Purchased · View spending
                  </button>
                )}
                <button
                  aria-label="Remove item"
                  className="danger"
                  onClick={() =>
                    ask({
                      action: "Delete",
                      title: "Delete this order?",
                      description: d.payments.length
                        ? "This order and its payments will be removed from your spending history."
                        : "This item will be removed from your buying list.",
                      accept: () =>
                        void auto.flush(
                          (saved) =>
                            void action(() =>
                              remove({ ...x, version: saved?.version }),
                            ),
                        ),
                    })
                  }
                >
                  <Trash2 />
                </button>
              </>
            )}
          </div>
        )}
      </fieldset>
    </section>
  );
}

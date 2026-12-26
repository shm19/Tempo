import { AlignLeft, Paperclip, ShoppingBag } from "lucide-react";
import { priceEach, type Row } from "./expenseData";
import { money } from "./purchases";

export function ExpenseRow({
  row: r,
  pressed,
  open,
}: {
  row: Row;
  pressed?: boolean;
  open: (row: Row) => void;
}) {
  return (
    <button
      className="expenseRow"
      data-record={r.expense?.id}
      aria-pressed={r.expense ? pressed : undefined}
      title={r.order ? "Open this Buying list order" : "Edit expense"}
      onClick={() => open(r)}
    >
      <span className="buyArt">{r.icon}</span>
      <span className="expenseWhat">
        <bdi>{r.description}</bdi>
        <small>
          <span className="expenseCategory">{r.category}</span>
          {r.order && (
            <span className="expenseTag">
              <ShoppingBag />
              Buying list
            </span>
          )}
          {r.qty !== undefined && r.qty > 1 && (
            <span>
              {r.qty} × {priceEach(r.amount, r.qty)}
            </span>
          )}
          {r.note && (
            <span>
              <AlignLeft />
              <bdi>{r.note}</bdi>
            </span>
          )}
          {r.receipt && (
            <span>
              <Paperclip />
              Receipt
            </span>
          )}
        </small>
      </span>
      <b>{money(r.amount)}</b>
    </button>
  );
}

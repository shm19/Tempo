import { AlignLeft, Paperclip, ShoppingBag } from "lucide-react";
import { type ExpenseCategory } from "./model";
import { useCalendar } from "./CalendarContext";
import { categoryIcon, type Row } from "./expenseData";
import { money } from "./purchases";

export function ExpenseRow({
  row: r,
  categories,
  pressed,
  open,
}: {
  row: Row;
  categories: ExpenseCategory[];
  pressed?: boolean;
  open: (row: Row) => void;
}) {
  const { displayDate } = useCalendar();
  return (
    <button
      className="expenseRow"
      data-record={r.expense?.id}
      aria-pressed={r.expense ? pressed : undefined}
      title={r.order ? "Open this Buying list order" : "Edit expense"}
      onClick={() => open(r)}
    >
      <span className="expenseDate">
        {displayDate(r.date, { month: "short", day: "numeric" })}
      </span>
      <span className="buyArt">{r.icon}</span>
      <span className="expenseWhat">
        <bdi>{r.description}</bdi>
        <small>
          {r.order && (
            <span className="expenseTag">
              <ShoppingBag />
              Buying list
            </span>
          )}
          {r.qty !== undefined && r.qty > 1 && (
            <span>
              {r.qty} × {money(r.unit ?? 0)}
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
      <span className="expenseCategory">
        <span aria-hidden="true">{categoryIcon(categories, r.category)}</span>{" "}
        {r.category}
      </span>
      <b>{money(r.amount)}</b>
    </button>
  );
}

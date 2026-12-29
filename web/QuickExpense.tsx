import { todayKey } from "./clock";
import { useRef, useState, type RefObject } from "react";
import { CaptureField } from "./CaptureField";
import { useCalendar } from "./CalendarContext";
import { DateTimePicker } from "./DateTimePicker";
import { Dropdown } from "./Dropdown";
import { Alert } from "./Feedback";
import { QuickShell } from "./QuickShell";
import { dropToken, extractCategory, useTokenMenu } from "./TokenMenu";
import {
  categoriesOf,
  categoryIcon,
  otherCategory,
  parseQuickAdd,
  spokenDay,
} from "./expenseData";
import { type Draft, type Item } from "./model";
import { preference } from "./preference";
import { money } from "./money";
import { count } from "./SpendingParts";

export function QuickExpense({
  items,
  put,
  announce,
  close,
  draft,
}: {
  items: Item[];
  put: (x: Draft) => Promise<Item>;
  announce: (item: Item, detail?: string) => void;
  close: () => void;
  draft: RefObject<string>;
}) {
  const { taskDate } = useCalendar();
  const today = todayKey();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(draft.current),
    [chosen, choose] = useState<string>(),
    [picked, pick] = useState<{ date: string; typed?: string }>(),
    [pending, wait] = useState(false),
    [error, fail] = useState("");
  const categories = categoriesOf(
    preference(items, today).data.expenseCategories,
  );
  const names = categories.map((c) => c.name);
  const options = names.map((name) => ({
    label: name,
    value: name,
    icon: <span aria-hidden="true">{categoryIcon(categories, name)}</span>,
  }));
  const tokens = extractCategory(text, names);
  const spoken = spokenDay(tokens.title, today);
  const date =
    picked && picked.typed === spoken.date
      ? picked.date
      : (spoken.date ?? today);
  const parsed = parseQuickAdd(spoken.text, categories, tokens.list ?? chosen);
  const category = parsed?.category ?? tokens.list ?? chosen ?? otherCategory;
  function type(next: string) {
    draft.current = next;
    setText(next);
    fail("");
  }
  const menu = useTokenMenu({
    title: text,
    set: type,
    field: input,
    lists: names,
    list: tokens.list ?? "",
    options,
    label: "Categories",
  });
  async function submit() {
    if (!parsed || pending) return;
    if (!parsed.amount) {
      fail("Add a price too, like “milk 120”.");
      return;
    }
    wait(true);
    fail("");
    try {
      const saved = await put({
        kind: "expense",
        title: parsed.description,
        date,
        data: {
          amount: parsed.amount,
          category,
          ...(parsed.qty && { qty: parsed.qty }),
        },
      });
      draft.current = "";
      announce(saved, money(parsed.amount));
      close();
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e));
      wait(false);
    }
  }
  return (
    <QuickShell
      title="Quick expense"
      saving="Saving expense…"
      pending={pending}
      input={input}
      close={close}
    >
      <CaptureField
        value={text}
        set={type}
        submit={submit}
        label="Expense"
        placeholder="Add an expense…"
        buttonLabel="Save expense"
        disabled={pending}
        inputRef={input}
        inputProps={menu.inputProps}
        onKeyDown={menu.onKeyDown}
        trailing={
          <>
            <span className="dateChip">
              <DateTimePicker
                kind="date"
                max={today}
                label={"Date: " + taskDate(date, today)}
                display={taskDate(date, today)}
                value={date}
                onChange={(next) => pick({ date: next, typed: spoken.date })}
              />
            </span>
            <Dropdown
              compact
              label="Category"
              value={category}
              disabled={pending}
              options={options}
              onChange={(name) => {
                choose(name);
                type(dropToken(text, names, "~"));
              }}
            />
          </>
        }
      >
        {menu.menu}
        {error && <Alert error>{error}</Alert>}
        {!!parsed?.amount && (
          <p className="quickRead" role="status">
            {[
              parsed.description,
              parsed.qty && count(parsed.qty, "item"),
              money(parsed.amount),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </CaptureField>
    </QuickShell>
  );
}

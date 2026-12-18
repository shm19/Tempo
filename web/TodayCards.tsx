import { useMemo, type ReactNode } from "react";
import {
  ArrowRight,
  BookHeart,
  Check,
  Play,
  Plus,
  Target,
  Timer,
  Wallet,
} from "lucide-react";
import { Badge } from "./Habits";
import { NoSpendLine } from "./NoSpendLine";
import { startFocus, useFocusClock } from "./FocusTimer";
import { useSettingsWrite } from "./useSettingsWrite";
import { expenseRows, markNoSpend, total } from "./expenseData";
import { money } from "./purchases";
import {
  changeDay,
  faces,
  habitCount,
  habitDue,
  journalFor,
  minutes,
  moods,
  type Draft,
  type Item,
} from "./model";
import { preference } from "./Personal";
import "./TodayCards.css";

type CardProps = {
  items: Item[];
  today: string;
  go: (target: string) => void;
  put: (x: Draft | Item, quiet?: boolean) => Promise<Item>;
  edit: (x: Item | Draft) => void;
  help: (text: string, error?: boolean) => void;
};

function Card({
  title,
  icon,
  meta,
  to,
  go,
  children,
}: {
  title: string;
  icon: ReactNode;
  meta?: string;
  to: string;
  go: (target: string) => void;
  children: ReactNode;
}) {
  return (
    <section className="todayCard" aria-label={title}>
      <div className="cardHead">
        {icon}
        <h2>{title}</h2>
        {meta && <small>{meta}</small>}
        <span className="grow" />
        <button
          className="cardLink"
          aria-label={"Open " + title}
          onClick={() => go(to)}
        >
          Open
          <ArrowRight />
        </button>
      </div>
      {children}
    </section>
  );
}

function HabitsCard({ items, today, go, put, help }: CardProps) {
  const habits = items.filter((x) => x.kind === "habit" && habitDue(x, today));
  const ticked = habits.filter(
    (h) => habitCount(h, today) >= (h.data.goal || 1),
  ).length;
  return (
    <Card
      title="Habits"
      icon={<Target />}
      meta={habits.length ? ticked + " of " + habits.length : undefined}
      to="Habits"
      go={go}
    >
      {habits.map((h) => {
        const goal = h.data.goal || 1;
        const n = habitCount(h, today);
        const full = n >= goal;
        return (
          <div className={"tdHabit" + (full ? " ticked" : "")} key={h.id}>
            <Badge habit={h} />
            <span className="tdName">
              <span>{h.title}</span>
              {goal > 1 && (
                <small>
                  {n} of {goal}
                </small>
              )}
            </span>
            {goal > 1 && !full && (
              <span className="tdCount">
                {n}/{goal}
              </span>
            )}
            <button
              className="tdCheck"
              aria-pressed={full}
              aria-label={h.title + (goal > 1 && !full ? ", add one" : "")}
              onClick={() =>
                void put(changeDay(h, today)).catch((e) =>
                  help(String(e), true),
                )
              }
            >
              {full ? <Check /> : goal > 1 ? <Plus /> : null}
            </button>
          </div>
        );
      })}
      {!habits.length && <p className="quiet">No habits due today.</p>}
    </Card>
  );
}

function FocusCard({ items, today, go }: CardProps) {
  const clock = useFocusClock();
  const sessions = useMemo(
    () =>
      items
        .filter((x) => x.kind === "focus" && x.date === today)
        .sort((a, b) => b.id - a.id),
    [items, today],
  );
  const spent = useMemo(
    () => sessions.reduce((n, x) => n + (x.data.minutes ?? 0), 0),
    [sessions],
  );
  return (
    <Card title="Focus" icon={<Timer />} to="Focus" go={go}>
      <div className="focusRow">
        <span className="grow">
          {clock ? (
            <>
              <span className="big" role="timer">
                {clock}
              </span>{" "}
              <small>session running</small>
            </>
          ) : (
            <>
              <span className="big">{minutes(spent)}</span>{" "}
              <small>focused today</small>
            </>
          )}
        </span>
        {clock ? (
          <button className="secondary" onClick={() => go("Focus")}>
            Open timer
          </button>
        ) : (
          <button
            className="primary"
            onClick={() => {
              startFocus();
              go("Focus");
            }}
          >
            <Play />
            Start
          </button>
        )}
      </div>
      {sessions[0] && (
        <small className="focusLast">Last: {sessions[0].title}</small>
      )}
    </Card>
  );
}

function JournalCard({ items, today, go, edit }: CardProps) {
  const entry = items.find((x) => x.kind === "journal" && x.date === today);
  const words = entry?.data.body?.trim().split(/\s+/).filter(Boolean).length;
  return (
    <Card
      title="Journal"
      icon={<BookHeart />}
      meta={entry ? "Written" : undefined}
      to="Journal"
      go={go}
    >
      {entry ? (
        <div className="journalDone">
          <small>
            {entry.data.mood
              ? faces[entry.data.mood - 1] +
                " " +
                moods[entry.data.mood - 1] +
                " · "
              : ""}
            {words ?? 0} words
          </small>
          <p dir="auto">{entry.data.body}</p>
        </div>
      ) : (
        <button
          className="journalPrompt"
          onClick={() => edit(journalFor(items, today))}
        >
          <BookHeart />
          Write today’s entry
        </button>
      )}
    </Card>
  );
}

function SpendingCard({ items, today, go, put, help }: CardProps) {
  const settings = useSettingsWrite(preference(items, today), put, help);
  const rows = useMemo(
    () => expenseRows(items, []).filter((r) => r.date === today),
    [items, today],
  );
  const marked = items.some(
    (x) => x.kind === "settings" && x.data.noSpendDays?.includes(today),
  );
  const mark = (on: boolean) =>
    void settings.write((d) => ({
      noSpendDays: markNoSpend(d.noSpendDays, today, on),
    }));
  return (
    <Card title="Spending today" icon={<Wallet />} to="Expenses" go={go}>
      {rows.length ? (
        <>
          <div className="spendTotal">
            <b>{money(total(rows))}</b>
            <small>
              added today · {rows.length} expense{rows.length > 1 ? "s" : ""}
            </small>
          </div>
          <div className="spendRows">
            {rows.map((r) => (
              <div key={r.key}>
                <span dir="auto">{r.description}</span>
                <b>{money(r.amount)}</b>
              </div>
            ))}
          </div>
        </>
      ) : (
        <NoSpendLine
          marked={marked}
          mark={() => mark(true)}
          undo={() => mark(false)}
        />
      )}
    </Card>
  );
}

export function TodayCards(props: CardProps) {
  return (
    <div className="todaySide">
      <HabitsCard {...props} />
      <FocusCard {...props} />
      <JournalCard {...props} />
      <SpendingCard {...props} />
    </div>
  );
}

import type { ReactNode } from "react";
import "./EmptyState.css";

export type EmptyArt = "list" | "inbox" | "calendar" | "sun" | "search";

const sheet = (
  <>
    <rect x="34" y="22" width="52" height="60" rx="8" className="esSheet" />
    <path d="M44 40h24M44 52h32M44 64h18" className="esLine" />
  </>
);

const arts: Record<EmptyArt, ReactNode> = {
  list: (
    <>
      {sheet}
      <circle cx="84" cy="78" r="11" className="esAccentFill" />
      <path d="M79 78l3.5 3.5L89 75" className="esAccent" />
    </>
  ),
  inbox: (
    <>
      <path
        d="M30 56l10-26h40l10 26v20a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6z"
        className="esSheet"
      />
      <path d="M30 56h18l4 8h16l4-8h18" className="esLine" />
      <path d="M50 40h20M48 48h24" className="esAccent" />
    </>
  ),
  calendar: (
    <>
      <rect x="30" y="26" width="60" height="54" rx="8" className="esSheet" />
      <path d="M30 42h60M46 20v12M74 20v12" className="esLine" />
      <circle cx="46" cy="56" r="2.5" className="esDot" />
      <circle cx="60" cy="56" r="2.5" className="esDot" />
      <circle cx="74" cy="56" r="5" className="esAccentFill" />
      <circle cx="46" cy="68" r="2.5" className="esDot" />
      <circle cx="60" cy="68" r="2.5" className="esDot" />
    </>
  ),
  sun: (
    <>
      <path d="M38 70a22 22 0 0 1 44 0z" className="esAccentFill" />
      <path
        d="M60 30v8M34 44l6 5M86 44l-6 5M26 62h8M86 62h8"
        className="esAccent"
      />
      <path d="M22 70h76M36 80h48" className="esLine" />
    </>
  ),
  search: (
    <>
      {sheet}
      <circle cx="78" cy="66" r="12" className="esAccentFill" />
      <path d="M87 75l9 9" className="esAccent" />
    </>
  ),
};

export function EmptyState({
  art,
  title,
  line,
  action,
}: {
  art: EmptyArt;
  title: string;
  line: string;
  action?: { label: string; run: () => void };
}) {
  return (
    <div className="emptyState">
      <svg viewBox="0 0 120 100" aria-hidden="true" focusable="false">
        <circle cx="60" cy="52" r="44" className="esHalo" />
        {arts[art]}
      </svg>
      <h3>{title}</h3>
      <p>{line}</p>
      {action && (
        <button className="secondary" onClick={action.run}>
          {action.label}
        </button>
      )}
    </div>
  );
}

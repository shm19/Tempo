const offline = () => navigator.onLine === false;
import { ConflictError, UploadInterrupted } from "./api";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { Alert, useConfirm } from "./Feedback";
import type { Item } from "./model";
import "./Autosave.css";
export type Proceed = (saved?: Item) => void;
export type SaveGuard = RefObject<((next: Proceed) => void) | null>;
type Snapshot = {
  revision: object;
  initial?: Item;
  dirty?: boolean;
  blocked?: boolean;
  validate: () => string;
  copyLabel?: string;
  write: (previous?: Item, copy?: boolean) => Promise<Item>;
  guard?: SaveGuard;
};
export function useAutosave(snapshot: Snapshot) {
  const latest = useRef(snapshot);
  const saved = useRef(snapshot.initial);
  const committed = useRef<object | undefined>(
    snapshot.dirty ? undefined : snapshot.revision,
  );
  const waiting = useRef(false);
  const [conflict, setConflict] = useState(false);
  const running = useRef(false);
  const timeout = useRef<number | undefined>(undefined);
  const after = useRef<Proceed | undefined>(undefined);
  const mounted = useRef(false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [error, fail] = useState("");
  const dirty = committed.current !== snapshot.revision;
  const ask = useConfirm();
  function finish() {
    const next = after.current;
    after.current = undefined;
    next?.(saved.current);
  }
  async function flush(next?: Proceed, create = false, copy = false) {
    window.clearTimeout(timeout.current);
    if (next) after.current = next;
    if (running.current) return;
    const current = latest.current;
    if (current.blocked) {
      after.current = undefined;
      return;
    }
    if (create && !saved.current) committed.current = undefined;
    if (committed.current === current.revision) {
      finish();
      return;
    }
    const issue = current.validate();
    if (issue) {
      setStatus("idle");
      if (after.current) {
        fail(issue);
        setStatus("error");
        after.current = undefined;
      }
      return;
    }
    if (offline()) {
      waiting.current = true;
      after.current = undefined;
      fail(
        "Offline. Keep this tab open. Changes will sync when you reconnect.",
      );
      setStatus("error");
      return;
    }
    waiting.current = false;
    setConflict(false);
    running.current = true;
    setStatus("saving");
    fail("");
    try {
      const result = await current.write(saved.current, copy);
      if (!mounted.current) return;
      saved.current = result;
      committed.current = current.revision;
      running.current = false;
      if (latest.current.revision !== current.revision) {
        void flush();
        return;
      }
      setStatus("saved");
      finish();
    } catch (e) {
      running.current = false;
      after.current = undefined;
      if (!mounted.current) return;
      setConflict(e instanceof ConflictError);
      waiting.current =
        offline() &&
        (!!saved.current || e instanceof UploadInterrupted) &&
        !copy;
      fail(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  }
  useLayoutEffect(() => {
    mounted.current = true;
    function reconnect() {
      if (waiting.current) void flush();
    }
    window.addEventListener("online", reconnect);
    return () => {
      window.removeEventListener("online", reconnect);
      mounted.current = false;
    };
  }, []);
  useLayoutEffect(() => {
    latest.current = snapshot;
    if (snapshot.guard) snapshot.guard.current = (next) => void flush(next);
    return () => {
      if (snapshot.guard) snapshot.guard.current = null;
    };
  });
  useLayoutEffect(() => {
    if (snapshot.blocked || !dirty) return;
    timeout.current = window.setTimeout(() => void flush(), 350);
    function hide() {
      if (document.hidden) void flush();
    }
    function protect(e: BeforeUnloadEvent) {
      if (running.current || committed.current !== latest.current.revision) {
        void flush();
        e.preventDefault();
        e.returnValue = true;
      }
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("beforeunload", protect);
    return () => {
      window.clearTimeout(timeout.current);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("beforeunload", protect);
    };
  }, [snapshot.revision, snapshot.blocked, dirty]);
  function indicator(discard?: () => void) {
    if (error)
      return (
        <Alert error>
          <span>{error}</span>
          {!(conflict && discard) && (
            <button type="button" onClick={() => void flush()}>
              Retry
            </button>
          )}
          {conflict && discard && snapshot.copyLabel && (
            <button
              type="button"
              onClick={() => void flush(discard, false, true)}
            >
              {snapshot.copyLabel}
            </button>
          )}
          {discard && (
            <button
              type="button"
              onClick={() =>
                ask({
                  title: "Discard unsaved changes?",
                  description:
                    "Only changes since the last successful save will be lost.",
                  action: "Discard",
                  accept: discard,
                })
              }
            >
              Discard changes
            </button>
          )}
        </Alert>
      );
    return (
      <small className="autoState" role="status">
        {status === "saving" ? (
          <>
            <LoaderCircle />
            Saving…
          </>
        ) : dirty ? (
          "Pending changes"
        ) : status === "saved" ? (
          <>
            <Check />
            Saved
          </>
        ) : null}
      </small>
    );
  }
  return {
    flush,
    indicator,
    saved: saved.current,
    quiet: !error && !dirty && status === "idle",
  };
}

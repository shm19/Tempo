import { SegmentedControl } from "./SegmentedControl";
import { useState, useEffect, useRef } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Alert, useConfirm } from "./Feedback";
import { Dropdown } from "./Dropdown";
import { dayKey, type Props } from "./model";
import "./FocusTimer.css";
const pad = (n: number) => String(n).padStart(2, "0");
const fmtClock = (ms: number) =>
  pad(Math.floor(Math.ceil(ms / 1000) / 60)) +
  ":" +
  pad(Math.ceil(ms / 1000) % 60);

type Session = {
  phase?: "focus" | "rest" | "stopwatch";
  ready?: boolean;
  start: number;
  task?: number;
  duration: number;
  remaining: number;
  since: number | null;
};
const timerKey = "tempo.timer.v1";
type Mode = "focus" | "stopwatch";
type Timers = { mode: Mode; session: Session | null; other: Session | null };
function modeOf(session: Session | null): Mode {
  return session?.phase === "stopwatch" ? "stopwatch" : "focus";
}
function validTimer(obj: Session | null): Session | null {
  if (
    !obj ||
    !Number.isSafeInteger(obj.start) ||
    !Number.isSafeInteger(obj.duration) ||
    obj.duration < 60000 ||
    obj.duration > (obj.phase === "stopwatch" ? 86400000 : 14400000) ||
    !Number.isFinite(obj.remaining) ||
    obj.remaining < 0 ||
    obj.remaining > obj.duration ||
    (obj.since !== null && !Number.isSafeInteger(obj.since))
  )
    return null;
  return obj;
}
function readTimer(): Timers {
  try {
    const stored = JSON.parse(localStorage.getItem(timerKey) || "null");
    const session = validTimer(
      stored?.session === undefined ? stored : stored.session,
    );
    const other = validTimer(stored?.other);
    const mode = session
      ? modeOf(session)
      : other && modeOf(other) === "focus"
        ? "stopwatch"
        : "focus";
    return {
      session,
      mode,
      other: other?.since === null && modeOf(other) !== mode ? other : null,
    };
  } catch {
    return { mode: "focus", session: null, other: null };
  }
}
const timeLeft = (s: Session, now: number) =>
  Math.max(
    0,
    s.remaining - (s.since === null ? 0 : Math.max(0, now - s.since)),
  );
function useTimer() {
  const [{ session, mode, other }, setTimers] = useState(readTimer);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const sync = () => {
      const state = readTimer();
      setTimers((prev) =>
        state.session || state.other ? state : { ...state, mode: prev.mode },
      );
      setNow(Date.now());
    };
    window.addEventListener("tempo-timer", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("tempo-timer", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const running =
    !!session && session.since !== null && timeLeft(session, now) > 0;
  useEffect(() => {
    if (!running) return;
    const tick = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(tick);
  }, [running]);
  function persist(next: Session | null, paused: Session | null, active: Mode) {
    if (next || paused)
      localStorage.setItem(
        timerKey,
        JSON.stringify({ session: next, other: paused }),
      );
    else localStorage.removeItem(timerKey);
    setTimers({ session: next, other: paused, mode: active });
    setNow(Date.now());
    window.dispatchEvent(new Event("tempo-timer"));
  }
  function switchMode(next: Mode) {
    if (next === mode) return;
    const paused = session
      ? { ...session, since: null, remaining: timeLeft(session, Date.now()) }
      : null;
    persist(other, paused, next);
  }
  function replaceFinished(finished: Session, next: Session | null) {
    const latest = readTimer();
    const matches = (timer: Session | null) =>
      timer?.start === finished.start &&
      timer.phase === finished.phase &&
      timer.since === null &&
      timer.remaining === finished.remaining &&
      timer.duration === finished.duration;
    if (matches(latest.session)) persist(next, latest.other, latest.mode);
    else if (matches(latest.other)) persist(latest.session, next, latest.mode);
  }
  const save = (next: Session | null) => persist(next, other, mode);
  return {
    session,
    other,
    mode,
    left: session ? timeLeft(session, now) : 0,
    save,
    switchMode,
    replaceFinished,
  };
}
const sessionOf = (
  phase: Session["phase"],
  duration: number,
  task?: number,
): Session => {
  const now = Date.now();
  return { phase, duration, remaining: duration, task, start: now, since: now };
};
export function startFocus() {
  localStorage.setItem(
    timerKey,
    JSON.stringify({
      session: sessionOf("focus", preferences().focus * minute),
      other: readTimer().other,
    }),
  );
  window.dispatchEvent(new Event("tempo-timer"));
}
export function useFocusClock() {
  const { session, left, other } = useTimer();
  return !session
    ? other
      ? "Paused"
      : ""
    : left === 0
      ? "Done"
      : session.ready
        ? "Rest"
        : session.since === null
          ? "Paused"
          : clockValue(session, left);
}

const minute = 60000;
const preferenceKey = "tempo.pomo.lengths";
type Lengths = { focus: number; rest: number };
const valid = (n: number) => Number.isInteger(n) && n > 0 && n <= 240;
function preferences(): Lengths {
  try {
    const prefs = JSON.parse(localStorage.getItem(preferenceKey) || "null");
    if (valid(prefs?.focus) && valid(prefs?.rest)) return prefs;
  } catch {}
  return { focus: 25, rest: 5 };
}
export const readLengths = preferences;
export const saveLengths = (next: Lengths) =>
  localStorage.setItem(preferenceKey, JSON.stringify(next));
export const lengthOk = valid;
export function FocusClock({ id }: { id: string }) {
  return <small id={id}>{useFocusClock()}</small>;
}
function clockValue(session: Session, left: number) {
  if (session.phase !== "stopwatch") return fmtClock(left);
  const seconds = Math.floor((session.duration - left) / 1000);
  return (
    (seconds >= 3600 ? pad(Math.floor(seconds / 3600)) + ":" : "") +
    pad(Math.floor(seconds / 60) % 60) +
    ":" +
    pad(seconds % 60)
  );
}

function LengthPicker({
  value,
  apply,
  close,
}: {
  value: Lengths;
  apply: (v: Lengths) => string;
  close: () => void;
}) {
  const box = useRef<HTMLFormElement>(null);
  const [focus, work] = useState(String(value.focus));
  const [rest, pause] = useState(String(value.rest));
  const [issue, setIssue] = useState("");
  const okay = valid(+focus) && valid(+rest);
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !box.current?.parentElement?.contains(event.target)
      )
        close();
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [close]);
  return (
    <form
      className="lengthPicker"
      ref={box}
      aria-label="Pomodoro durations"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (okay) setIssue(apply({ focus: +focus, rest: +rest }));
      }}
    >
      <label>
        Focus
        <input
          type="number"
          autoFocus
          aria-label="Focus minutes"
          value={focus}
          onChange={(e) => work(e.target.value)}
          min={1}
          max={240}
        />
        min
      </label>
      <label>
        Rest
        <input
          type="number"
          aria-label="Rest minutes"
          value={rest}
          onChange={(e) => pause(e.target.value)}
          min={1}
          max={240}
        />
        min
      </label>
      {!okay && <small>Use 1–240 whole minutes.</small>}
      {okay && issue && <small role="alert">{issue}</small>}
      <div>
        <button type="button" className="secondary" onClick={close}>
          Cancel
        </button>
        <button className="primary" disabled={!okay}>
          OK
        </button>
      </div>
    </form>
  );
}

export function FocusTimer({
  items,
  put,
  focusId,
}: Pick<Props, "items" | "put" | "focusId">) {
  const ask = useConfirm();
  const { session, left, save, mode, switchMode, other, replaceFinished } =
    useTimer();
  const [lengths, setLengths] = useState(preferences);
  const [editing, edit] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [choice, choose] = useState(session?.task ?? focusId);
  const [busy, setBusy] = useState(false);
  const shown = useRef(0);
  const [error, fail] = useState("");
  const selected = session ? session.task : choice;
  const task = items.find((x) => x.kind === "task" && x.id === selected);
  const phase = session ? (session.phase ?? "focus") : mode;
  const watch = phase === "stopwatch",
    rest = phase === "rest";
  const complete = !!session && left === 0;
  useEffect(() => {
    if (complete) edit(false);
  }, [complete]);
  const paused = session?.since === null;
  const total = session?.duration ?? (watch ? 1440 : lengths.focus) * minute;
  const elapsed = session ? total - left : 0;
  const time = session
    ? clockValue(session, left)
    : watch
      ? "00:00"
      : fmtClock(total);
  const threshold =
    items.find((x) => x.kind === "settings")?.data.breakMinutes ?? 90;
  const status = complete
    ? rest
      ? "Rest complete"
      : "Complete"
    : session?.ready
      ? "Rest"
      : paused
        ? "Paused"
        : rest
          ? "Resting"
          : session
            ? "Focusing"
            : watch
              ? "Stopwatch"
              : "Focus";
  function close() {
    edit(false);
    trigger.current?.focus();
  }
  function apply(next: Lengths) {
    const duration = (rest ? next.rest : next.focus) * minute;
    if (session && !watch) {
      const spent = session.duration - timeLeft(session, Date.now());
      if (duration < spent) {
        return "Duration cannot be shorter than elapsed time.";
      }
      save({
        ...session,
        duration,
        remaining: duration - spent,
        since: paused ? null : Date.now(),
      });
    }
    setLengths(next);
    localStorage.setItem(preferenceKey, JSON.stringify(next));
    fail("");
    close();
    return "";
  }
  function start() {
    fail("");
    save(sessionOf(mode, total, task?.id));
  }
  function toggle() {
    if (!session) return;
    const now = Date.now();
    save({
      ...session,
      ready: false,
      since: paused ? now : null,
      remaining: timeLeft(session, now),
    });
  }
  async function finish() {
    if (!session || busy || rest) return;
    const actual = timeLeft(session, Date.now());
    const amount = Math.floor((session.duration - actual) / minute);
    if (amount < 1) {
      save({ ...session, since: null, remaining: actual });
      discard(true);
      return;
    }
    const start = new Date(session.start);
    const finished = { ...session, since: null, remaining: actual };
    save(finished);
    setBusy(true);
    fail("");
    try {
      await put({
        kind: "focus",
        title: task?.title || "Focus session",
        date: dayKey(start),
        data: {
          minutes: amount,
          time: pad(start.getHours()) + ":" + pad(start.getMinutes()),
          ...(task ? { taskId: task.id, list: task.data.list } : {}),
        },
      });
      if (!watch && actual === 0) {
        const duration = lengths.rest * minute;
        replaceFinished(finished, {
          phase: "rest",
          start: Date.now(),
          remaining: duration,
          duration,
          since: null,
          task: session.task,
          ready: true,
        });
      } else replaceFinished(finished, null);
    } catch {
      fail("Session paused. Finish again when connected.");
    } finally {
      setBusy(false);
    }
  }
  function discard(short = false) {
    ask({
      action: "Discard",
      title: short ? "End this short session?" : "Discard this session?",
      description: short
        ? "History records whole minutes. Ending now will discard this session."
        : "Your unsaved focus time will be lost.",
      accept: () => {
        save(null);
        fail("");
      },
    });
  }
  const progress = watch ? (elapsed % minute) / minute : elapsed / total;
  const rewind = progress < shown.current;
  useEffect(() => {
    shown.current = progress;
  });
  const clock = <span role="timer">{time}</span>;
  return (
    <div className="pl-card pl-focus-box" data-phase={phase}>
      <SegmentedControl
        label="Timer mode"
        value={mode}
        disabled={busy}
        options={[
          {
            value: "focus",
            label: (
              <>
                Pomo{watch && other && <Pause aria-hidden="true" size={12} />}
              </>
            ),
          },
          {
            value: "stopwatch",
            label: (
              <>
                Stopwatch
                {!watch && other && <Pause aria-hidden="true" size={12} />}
              </>
            ),
          },
        ]}
        onChange={(next) => {
          switchMode(next);
          edit(false);
          fail("");
        }}
      />
      <div className="clockBody">
        <Dropdown
          label="Focus on"
          value={String(task?.id ?? "")}
          disabled={!!session}
          onChange={(value) => choose(Number(value) || undefined)}
          options={[
            { label: "Open focus", value: "" },
            ...items
              .filter(
                (x) => x.kind === "task" && (!x.data.done || x.id === selected),
              )
              .map((t) => ({
                value: String(t.id),
                label: t.data.list + " · " + t.title,
              })),
          ]}
        />
        <div className="pl-ring">
          <svg
            viewBox="0 0 340 340"
            role="progressbar"
            aria-label="Timer progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <circle
              className="ticks"
              cx="170"
              cy="170"
              r="160"
              pathLength={60}
              strokeDasharray="0.06 0.94"
            />
            <circle className="track" cx="170" cy="170" r="150" />
            <circle
              className="progress"
              cx="170"
              cy="170"
              r="150"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={100 - progress * 100}
              style={rewind ? { transition: "none" } : undefined}
            />
          </svg>
          <div>
            {watch || complete ? (
              clock
            ) : (
              <button
                ref={trigger}
                className="clockEdit"
                aria-label="Edit focus and rest durations"
                title="Edit focus and rest durations"
                aria-expanded={editing}
                disabled={busy}
                onClick={() => edit(!editing)}
              >
                {clock}
              </button>
            )}
            <small>{status}</small>
            {editing && !watch && !complete && (
              <LengthPicker
                value={
                  session ? { ...lengths, [phase]: total / minute } : lengths
                }
                apply={apply}
                close={close}
              />
            )}
          </div>
        </div>
        <div className="clockControls">
          {!session ? (
            <button className="primary" onClick={start}>
              <Play />
              Start
            </button>
          ) : (
            <>
              {!complete && (
                <button className="primary" disabled={busy} onClick={toggle}>
                  {paused ? <Play /> : <Pause />}
                  {session.ready ? "Start rest" : paused ? "Continue" : "Pause"}
                </button>
              )}
              {rest ? (
                <button
                  className={complete ? "primary" : "secondary"}
                  onClick={() => save(null)}
                >
                  {complete ? "Back to focus" : "Skip rest"}
                </button>
              ) : (
                <>
                  <button
                    className={complete ? "primary" : "secondary"}
                    disabled={busy}
                    onClick={finish}
                  >
                    Finish
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => discard()}
                    aria-label="Discard"
                    title="Discard"
                  >
                    <RotateCcw />
                  </button>
                </>
              )}
            </>
          )}
        </div>
        {(session?.ready ||
          (session &&
            !rest &&
            threshold > 0 &&
            elapsed >= threshold * minute)) && (
          <div className="breakCard" role="status">
            <h3>Time for a break.</h3>
            <p>Rest is excluded from focus time.</p>
          </div>
        )}
        <small>
          {!session && !watch
            ? lengths.focus + " min focus · " + lengths.rest + " min rest"
            : rest
              ? session?.ready
                ? ""
                : "Rest is excluded from focus time."
              : session && elapsed < minute
                ? "History starts at one full minute."
                : session
                  ? "Only whole minutes are saved."
                  : ""}
        </small>
        {error && <Alert error>{error}</Alert>}
      </div>
    </div>
  );
}

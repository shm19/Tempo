import { useEffect, useState } from "react";
import { Bell, History } from "lucide-react";
import { dayKey, type Draft, type Props } from "./model";
import "./ActivityCheckIn.css";

const key = "tempo.activity.hour";
const changed = "tempo-activity-check-in";
const hour = 3600000;
const clock = (d: Date) => d.toTimeString().slice(0, 5);
function boundary(now: Date) {
  return (
    now.getTime() -
    now.getMinutes() * 60000 -
    now.getSeconds() * 1000 -
    now.getMilliseconds()
  );
}
function lastHour(end: number): Draft {
  const start = new Date(end - hour);
  return {
    kind: "activity",
    title: "",
    date: dayKey(start),
    data: { time: clock(start), minutes: 60, list: "Inbox" },
  };
}
function remember(value: number | null) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, String(value));
  window.dispatchEvent(new Event(changed));
}
function useCheckIns() {
  const [last, setLast] = useState(() => localStorage.getItem(key));
  useEffect(() => {
    function update() {
      setLast(localStorage.getItem(key));
    }
    window.addEventListener(changed, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(changed, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return last;
}
type Options = Pick<Props, "edit">;
export function ActivityCheckInOptions({ edit }: Options) {
  const last = useCheckIns();
  return (
    <div className="checkInOptions flex wrap">
      <label className="flex">
        <input
          type="checkbox"
          checked={last !== null}
          onChange={(e) =>
            remember(e.target.checked ? boundary(new Date()) : null)
          }
        />
        Hourly check-in
      </label>
      <small>In Tempo on this device</small>
      <span className="grow" />
      <button
        className="secondary"
        onClick={() =>
          edit(lastHour(Date.now()), () => {
            if (last !== null) remember(boundary(new Date()));
          })
        }
      >
        <History />
        Log last hour
      </button>
    </div>
  );
}
export function ActivityCheckIn({ edit }: Options) {
  const last = useCheckIns();
  const [now, tick] = useState(() => new Date());
  useEffect(() => {
    if (last === null) return;
    function update() {
      tick(new Date());
    }
    update();
    const timer = setInterval(update, 15000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [last]);
  const end = boundary(now);
  if (last === null || Number(last) >= end || now.getMinutes() >= 5)
    return null;
  const draft = lastHour(end);
  const skip = () => remember(end);
  return (
    <aside className="activityCheckIn" role="status">
      <Bell />
      <div>
        <strong>What did you do last hour?</strong>
        <small>
          {draft.data.time} – {clock(new Date(end))}
        </small>
        <div className="flex">
          <button className="primary" onClick={() => edit(draft, skip)}>
            Log
          </button>
          <button onClick={skip}>Skip</button>
        </div>
      </div>
    </aside>
  );
}

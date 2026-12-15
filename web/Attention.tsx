import { Alert } from "./Feedback";
import { useEffect, useState } from "react";
import { Monitor } from "lucide-react";
import { request } from "./api";
type Usage = { app: string; seconds: number };
const duration = (s: number) =>
  s < 60
    ? s + "s"
    : Math.floor(s / 60) + "m" + (s % 60 ? " " + (s % 60) + "s" : "");
export function Attention({ date }: { date: string }) {
  const [rows, set] = useState<Usage[]>([]),
    [error, fail] = useState(false);
  useEffect(() => {
    let active = true;
    async function fetchTotals() {
      try {
        const data = await (
          await request("attention?date=" + encodeURIComponent(date))
        ).json();
        if (active) {
          set(data);
          fail(false);
        }
      } catch {
        if (active) fail(true);
      }
    }
    set([]);
    void fetchTotals();
    const interval = setInterval(fetchTotals, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [date]);
  const total = rows.reduce((n, x) => n + x.seconds, 0);
  return (
    <section className="box attention">
      <h2>
        <Monitor />
        Mac attention{" "}
        <small>{total ? duration(total) + " sampled" : "Optional"}</small>
      </h2>
      {error ? (
        <Alert error>App totals unavailable</Alert>
      ) : rows.length ? (
        <>
          {rows.map((x) => (
            <div key={x.app} className="measure">
              <div className="flex">
                {x.app}
                <span className="grow" />
                {duration(x.seconds)}
              </div>
              <div>
                <div
                  style={{
                    width: (100 * x.seconds) / total + "%",
                    background: "var(--mint)",
                  }}
                />
              </div>
            </div>
          ))}
          <p className="caption">
            Estimated foreground time. Excluded from recorded totals to avoid
            counting sessions twice.
          </p>
        </>
      ) : (
        <>
          <p>
            No app samples for this date. To track foreground app names on your
            Mac, run this command from the Tempo folder. Press Control-C to
            stop.
          </p>
          <code>./bin/tempo observe</code>
        </>
      )}
    </section>
  );
}

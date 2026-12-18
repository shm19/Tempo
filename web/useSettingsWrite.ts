import { useRef, useState } from "react";
import type { Data, Draft, Item } from "./model";

export type SettingsWrite = {
  write: (build: (data: Data) => Partial<Data>) => Promise<boolean>;
  busy: boolean;
  current: () => Item | Draft;
};
const versionOf = (x: Item | Draft) => ("version" in x ? (x.version ?? 0) : 0);

export function useSettingsWrite(
  prefs: Item | Draft,
  put: (x: Item | Draft, quiet?: boolean) => Promise<Item>,
  help: (text: string, error?: boolean) => void,
): SettingsWrite {
  const [pending, setPending] = useState(0);
  const latest = useRef(prefs),
    queue = useRef<Promise<unknown>>(Promise.resolve());
  if (versionOf(prefs) >= versionOf(latest.current)) latest.current = prefs;
  function write(build: (data: Data) => Partial<Data>) {
    setPending((n) => n + 1);
    const run = queue.current.then(async () => {
      const base = latest.current;
      const next = { ...base, data: { ...base.data, ...build(base.data) } };
      if (JSON.stringify(next.data) === JSON.stringify(base.data)) return true;
      try {
        latest.current = await put(next, true);
        return true;
      } catch (e) {
        help(e instanceof Error ? e.message : String(e), true);
        return false;
      }
    });
    queue.current = run;
    void run.then(() => setPending((n) => n - 1));
    return run;
  }
  return { write, busy: pending > 0, current: () => latest.current };
}

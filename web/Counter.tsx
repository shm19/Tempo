import { useLayoutEffect, useRef, useState } from "react";

export function Counter({
  value,
  format = String,
}: {
  value: number;
  format?: (n: number) => string;
}) {
  const [number, setNumber] = useState(value);
  const current = useRef(value);
  useLayoutEffect(() => {
    const from = current.current;
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function show(n: number) {
      current.current = n;
      setNumber(n);
    }
    function finish() {
      cancelAnimationFrame(frame);
      show(value);
    }
    if (from === value || !media || media.matches) {
      show(value);
      return;
    }
    const start = performance.now();
    function tick(now: number) {
      const t = Math.max(0, (now - start) / 350);
      if (t >= 1) {
        show(value);
        return;
      }
      show(Math.round(value + (from - value) * (1 - t) ** 2));
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    media.addEventListener("change", finish);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", finish);
    };
  }, [value]);
  return <>{format(number)}</>;
}

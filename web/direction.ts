import { useLayoutEffect, useRef, type RefObject } from "react";

export function useDirection(
  date: string,
  provided?: RefObject<HTMLDivElement | null>,
) {
  const own = useRef<HTMLDivElement>(null);
  const ref = provided ?? own;
  const prior = useRef(date);
  const running = useRef<Animation | undefined>(undefined);
  useLayoutEffect(() => {
    const previous = prior.current;
    prior.current = date;
    const el = ref.current;
    if (!el || previous === date || !el.animate) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    const last = running.current;
    const start =
      last?.playState === "running"
        ? getComputedStyle(el).translate
        : previous < date
          ? "20px"
          : "-20px";
    last?.cancel();
    const animation = el.animate([{ translate: start }, { translate: "0px" }], {
      duration: 220,
      easing: "cubic-bezier(.2,.75,.25,1)",
    });
    running.current = animation;
    const stop = () => animation.cancel();
    media.addEventListener("change", stop, { once: true });
    const clean = () => media.removeEventListener("change", stop);
    animation.onfinish = clean;
    animation.oncancel = clean;
  }, [date, ref]);
  useLayoutEffect(() => () => running.current?.cancel(), []);
  return ref;
}

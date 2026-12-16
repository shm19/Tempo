import { useEffect } from "react";

export function usePointer() {
  useEffect(() => {
    let card: HTMLElement | null = null;
    let point: { x: number; y: number } | undefined;
    function light() {
      const target =
        point &&
        document
          .elementFromPoint(point.x, point.y)
          ?.closest<HTMLElement>(
            ".taskRow,.hbRow,.libraryRow,.focusTotals>div,.hbStats>div",
          );
      if (card !== target) {
        card?.style.removeProperty("--spot");
        card = target ?? null;
      }
      if (!card || !point) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty(
        "--spot",
        point.x -
          box.left -
          card.clientLeft +
          "px " +
          (point.y - box.top - card.clientTop) +
          "px",
      );
    }
    function extinguish() {
      point = undefined;
      light();
    }
    function illuminate(e: PointerEvent) {
      point =
        e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : undefined;
      light();
    }
    document.addEventListener("pointermove", illuminate);
    document.addEventListener("pointerleave", extinguish);
    document.addEventListener("scroll", light, true);
    window.addEventListener("blur", extinguish);
    let active: HTMLElement | null = null;
    const clear = () => {
      active?.style.removeProperty("--lean-x");
      active?.style.removeProperty("--lean-y");
      active = null;
    };
    const track = (e: PointerEvent) => {
      const next =
        e.pointerType === "mouse" && e.target instanceof Element
          ? e.target.closest<HTMLElement>("button.primary:enabled")
          : null;
      if (next !== active) clear();
      if (!next) return;
      active = next;
      const box = next.getBoundingClientRect();
      const x = e.clientX - box.left,
        y = e.clientY - box.top;
      const dx = x - box.width / 2,
        dy = y - box.height / 2;
      const factor = Math.min(0.15, 9 / Math.max(1, Math.hypot(dx, dy)));
      next.style.setProperty("--lean-x", dx * factor + "px");
      next.style.setProperty("--lean-y", dy * factor + "px");
    };
    const out = (e: PointerEvent) => {
      if (!(
        e.relatedTarget instanceof Node && active?.contains(e.relatedTarget)
      ))
        clear();
    };
    document.addEventListener("pointermove", track);
    document.addEventListener("pointerout", out);
    document.addEventListener("scroll", clear, true);
    window.addEventListener("blur", clear);
    return () => {
      extinguish();
      document.removeEventListener("pointermove", illuminate);
      document.removeEventListener("pointerleave", extinguish);
      document.removeEventListener("scroll", light, true);
      window.removeEventListener("blur", extinguish);
      clear();
      document.removeEventListener("pointermove", track);
      document.removeEventListener("pointerout", out);
      document.removeEventListener("scroll", clear, true);
      window.removeEventListener("blur", clear);
    };
  }, []);
}

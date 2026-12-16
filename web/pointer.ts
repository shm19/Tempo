import { useEffect } from "react";

export function usePointer() {
  useEffect(() => {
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
      clear();
      document.removeEventListener("pointermove", track);
      document.removeEventListener("pointerout", out);
      document.removeEventListener("scroll", clear, true);
      window.removeEventListener("blur", clear);
    };
  }, []);
}

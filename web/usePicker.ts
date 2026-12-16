import { useRef, useLayoutEffect, type RefObject } from "react";

export function usePicker(
  open: boolean,
  trigger: RefObject<HTMLButtonElement | null>,
  box: RefObject<HTMLElement | null>,
  close: () => void,
  mode: "dialog" | "listbox" = "dialog",
) {
  const dismiss = useRef(close);
  dismiss.current = close;
  useLayoutEffect(() => {
    if (!open) {
      dismiss.current();
      return;
    }
    const popup = box.current!,
      button = trigger.current!;
    popup.showPopover?.();
    function place() {
      const rect = button.getBoundingClientRect();
      const vp = window.visualViewport;
      const width = vp?.width ?? window.innerWidth,
        height = vp?.height ?? window.innerHeight;
      const x = vp?.offsetLeft ?? 0,
        y = vp?.offsetTop ?? 0;
      if (mode === "listbox") {
        const w = Math.min(Math.max(rect.width, 204), Math.max(0, width - 20));
        popup.style.width = w + "px";
        const below = height + y - rect.bottom - 16,
          above = rect.top - y - 16;
        const up = below < Math.min(popup.scrollHeight, 270) && above > below;
        popup.style.left =
          Math.max(x + 10, Math.min(rect.left, x + width - w - 10)) + "px";
        popup.style.maxHeight =
          Math.min(270, Math.max(0, up ? above : below)) + "px";
        popup.style.top =
          (up ? rect.top - 6 - popup.offsetHeight : rect.bottom + 6) + "px";
        return;
      }
      popup.style.maxHeight = Math.max(0, height - 16) + "px";
      popup.style.left =
        Math.max(
          x + 8,
          Math.min(rect.left, x + width - popup.offsetWidth - 8),
        ) + "px";
      popup.style.top =
        Math.max(
          y + 8,
          Math.min(
            rect.bottom + popup.offsetHeight + 14 > height + y &&
              rect.top - y > popup.offsetHeight + 14
              ? rect.top - popup.offsetHeight - 6
              : rect.bottom + 6,
            y + height - popup.offsetHeight - 8,
          ),
        ) + "px";
    }
    function outside(e: Event) {
      if (
        e.target instanceof Node &&
        !popup.contains(e.target) &&
        !button.contains(e.target)
      )
        dismiss.current();
    }
    place();
    if (mode === "dialog") popup.focus({ preventScroll: true });
    const observer = window.ResizeObserver ? new ResizeObserver(place) : null;
    observer?.observe(popup);
    window.addEventListener("resize", place);
    window.visualViewport?.addEventListener("resize", place);
    if (mode === "listbox") document.addEventListener("scroll", outside, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("resize", place);
      document.removeEventListener("scroll", outside, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
    };
  }, [open, mode]);
}

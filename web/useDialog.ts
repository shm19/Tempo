import { useLayoutEffect, useRef, type RefObject } from "react";

export function useDialog(initial?: RefObject<HTMLInputElement | null>) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.activeElement;
    element.showModal();
    element.tabIndex = -1;
    (initial?.current ?? element).focus({ preventScroll: true });
    return () => {
      const restore = element.contains(document.activeElement);
      element.close();
      if (restore && previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [initial]);
  return dialog;
}

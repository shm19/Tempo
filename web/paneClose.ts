export function clearPaneGhosts() {
  document.querySelectorAll(".paneGhost").forEach((ghost) => ghost.remove());
}

export function closePane(
  pane: HTMLElement | null,
  done: () => void,
  returnTo?: HTMLElement | null,
) {
  clearPaneGhosts();
  if (
    pane &&
    typeof pane.animate === "function" &&
    !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  ) {
    const box = pane.getBoundingClientRect();
    const ghost = pane.cloneNode(true) as HTMLElement;
    ghost.removeAttribute("id");
    ghost
      .querySelectorAll("[id]")
      .forEach((node) => node.removeAttribute("id"));
    ghost.classList.add("paneGhost");
    ghost.setAttribute("aria-hidden", "true");
    ghost.inert = true;
    Object.assign(ghost.style, {
      position: "fixed",
      left: box.left + "px",
      top: box.top + "px",
      width: box.width + "px",
      height: box.height + "px",
      margin: "0",
      zIndex: "6",
      pointerEvents: "none",
      animation: "none",
    });
    document.body.append(ghost);
    ghost.scrollTop = pane.scrollTop;
    const slide = ghost.animate(
      [
        { opacity: 1, translate: "0 0" },
        { opacity: 0, translate: "48px 0" },
      ],
      { duration: 220, easing: "cubic-bezier(.65,0,.35,1)", fill: "forwards" },
    );
    slide.onfinish = slide.oncancel = () => ghost.remove();
  }
  done();
  if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
}

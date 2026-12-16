import { Component, createRef, type ReactNode } from "react";

type Props = { sequence: string; children: ReactNode };
type Snapshot = { focus: Element | null; tops: Map<HTMLElement, number> };
export class SortedGroup extends Component<Props> {
  private group = createRef<HTMLElement>();
  private moving = new WeakMap<HTMLElement, Animation>();
  getSnapshotBeforeUpdate(previous: Props): Snapshot | null {
    const group = this.group.current;
    if (!group || previous.sequence === this.props.sequence) return null;
    const focus = document.activeElement;
    const tops = new Map<HTMLElement, number>();
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      group
        .querySelectorAll<HTMLElement>(".taskRow")
        .forEach((row) => tops.set(row, row.getBoundingClientRect().top));
    return { focus: group.contains(focus) ? focus : null, tops };
  }
  componentDidUpdate(_: Props, _state: unknown, snapshot: Snapshot | null) {
    if (!snapshot) return;
    const { focus, tops } = snapshot;
    if (
      focus instanceof HTMLElement &&
      focus.isConnected &&
      document.activeElement === document.body
    )
      focus.focus({ preventScroll: true });
    for (const row of tops.keys()) this.moving.get(row)?.cancel();
    const moves = Array.from(tops, ([row, top]) => ({
      row,
      delta: top - row.getBoundingClientRect().top,
    }));
    for (const { row, delta } of moves) {
      if (!row.isConnected || !delta || !row.animate) continue;
      const animation = row.animate(
        [{ translate: "0 " + delta + "px" }, { translate: "0 0" }],
        { duration: 240, easing: "cubic-bezier(.2,.75,.25,1)" },
      );
      this.moving.set(row, animation);
    }
  }
  render() {
    return (
      <section ref={this.group} className="taskGroup">
        {this.props.children}
      </section>
    );
  }
}

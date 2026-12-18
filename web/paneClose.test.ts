import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearPaneGhosts, closePane } from "./paneClose";

let slides: Animation[] = [];
const pane = () => document.querySelector<HTMLElement>("#pane")!;
const ghosts = () => document.querySelectorAll(".paneGhost");

beforeEach(() => {
  slides = [];
  document.body.innerHTML =
    '<button class="row">Rent</button><aside id="pane"><label for="t">Title</label><input id="t"></aside>';
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: vi.fn(() => {
      const slide = {} as Animation;
      slides.push(slide);
      return slide;
    }),
  });
});
afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  Reflect.deleteProperty(window, "matchMedia");
  document.body.innerHTML = "";
});
const end = (slide: Animation, kind: "onfinish" | "oncancel") =>
  slide[kind]?.call(slide, new Event("end") as AnimationPlaybackEvent);

it("closes at once when the browser cannot animate", () => {
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  const done = vi.fn();
  closePane(pane(), done);
  expect(done).toHaveBeenCalledOnce();
  expect(ghosts()).toHaveLength(0);
});

it("adds no ghost under reduced motion", () => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({ matches: true }),
  });
  closePane(pane(), vi.fn());
  expect(ghosts()).toHaveLength(0);
});

it("slides a hidden copy without ids out and removes it when finished", () => {
  const done = vi.fn();
  closePane(pane(), done);
  expect(done).toHaveBeenCalledOnce();
  const ghost = document.querySelector<HTMLElement>(".paneGhost")!;
  expect(ghost.getAttribute("aria-hidden")).toBe("true");
  expect(ghost.style.position).toBe("fixed");
  expect(ghost.querySelectorAll("[id]")).toHaveLength(0);
  expect(ghost.id).toBe("");
  end(slides[0], "onfinish");
  expect(ghosts()).toHaveLength(0);
});

it("removes the ghost when its animation is cancelled", () => {
  closePane(pane(), vi.fn());
  end(slides[0], "oncancel");
  expect(ghosts()).toHaveLength(0);
});

it("keeps one ghost when a second close starts before the first ends", () => {
  closePane(pane(), vi.fn());
  closePane(pane(), vi.fn());
  expect(ghosts()).toHaveLength(1);
});

it("reopening a pane clears a running ghost", () => {
  closePane(pane(), vi.fn());
  clearPaneGhosts();
  expect(ghosts()).toHaveLength(0);
});

it("returns focus to the row that was open", () => {
  const row = document.querySelector<HTMLElement>(".row")!;
  closePane(pane(), vi.fn(), row);
  expect(document.activeElement).toBe(row);
});

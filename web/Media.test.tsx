import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Media } from "./Media";

beforeEach(() => {
  vi.stubGlobal(
    "URL",
    Object.assign(class extends URL {}, {
      createObjectURL: vi.fn(() => "blob:tempo-photo"),
      revokeObjectURL: vi.fn(),
    }),
  );
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("opens a photo in an in-app dialog and restores focus when it closes", async () => {
  render(
    <Media
      values={[new Blob(["photo"], { type: "image/png" })]}
      change={vi.fn()}
      busy={vi.fn()}
    />,
  );
  const thumbnail = await screen.findByRole("button", {
    name: "Open photo preview",
  });
  expect(thumbnail.closest("a")).toBeNull();
  thumbnail.focus();
  fireEvent.click(thumbnail);
  const viewer = screen.getByRole("dialog", { name: "Photo preview" });
  expect(within(viewer).getByRole("img").getAttribute("src")).toBe(
    "blob:tempo-photo",
  );
  expect(document.activeElement).toBe(
    within(viewer).getByRole("button", { name: "Close photo preview" }),
  );
  fireEvent(viewer, new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(thumbnail);
});

it("keeps audio attachments in the inline player", async () => {
  const view = render(
    <Media
      values={[new Blob(["audio"], { type: "audio/webm" })]}
      change={vi.fn()}
      busy={vi.fn()}
    />,
  );
  await waitFor(() =>
    expect(
      view.container.querySelector("audio")?.hasAttribute("controls"),
    ).toBe(true),
  );
  expect(
    screen.queryByRole("button", { name: "Open photo preview" }),
  ).toBeNull();
});

import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Writing } from "./Personal";
import type { Item } from "./model";

afterEach(cleanup);
const today = "2026-12-14";
const entry: Item = {
  id: 3,
  kind: "journal",
  title: "Rain, finally",
  date: "2026-12-12",
  data: { body: "The rain came", mood: 4 },
};
const settings: Item = {
  id: 4,
  kind: "settings",
  title: "Preferences",
  date: today,
  data: { journalTemplate: "Three good things" },
};
const view = (edit = vi.fn(), details?: string) =>
  render(
    <Writing
      items={[entry, settings]}
      today={today}
      put={vi.fn()}
      edit={edit}
      go={vi.fn()}
      telegram={false}
      help={vi.fn()}
      details={details}
    />,
  );

it("keeps the entries list first in the DOM with the writing column after it", () => {
  const v = view();
  const columns = [...v.container.querySelector(".library")!.children];
  expect(columns.map((c) => c.className)).toEqual([
    "libraryList",
    "writingDetail",
  ]);
  expect(screen.getByText("Rain, finally").closest(".libraryRow")).toBeTruthy();
});

it("opens today's entry from the template on arrival, but not over an open entry", () => {
  const edit = vi.fn();
  view(edit);
  expect(edit).toHaveBeenCalledTimes(1);
  expect(edit).toHaveBeenCalledWith({
    kind: "journal",
    title: "",
    date: today,
    data: { body: "Three good things" },
  });
  cleanup();
  const busy = vi.fn();
  view(busy, "open");
  expect(busy).not.toHaveBeenCalled();
});

it("opens a day from the week strip and marks days that have an entry", () => {
  const edit = vi.fn();
  view(edit);
  const strip = screen.getByRole("group", { name: "Pick a day" });
  const written = strip.querySelector<HTMLButtonElement>(
    '[aria-label="Sat, Dec 12, written"]',
  )!;
  expect(written.className).toBe("written");
  fireEvent.click(written);
  expect(edit).toHaveBeenLastCalledWith(entry);
  expect(written.getAttribute("aria-pressed")).toBe("true");
  expect(strip.querySelectorAll("button")).toHaveLength(7);
  expect(strip.lastElementChild?.getAttribute("aria-label")).toBe(
    "Mon, Dec 14",
  );
});

it("shows tags with # on previews and finds them with or without #", () => {
  const tagged: Item = {
    ...entry,
    data: { ...entry.data, tags: ["weekend"] },
  };
  const show = (query: string) =>
    render(
      <Writing
        items={[tagged, settings]}
        today={today}
        put={vi.fn()}
        edit={vi.fn()}
        go={vi.fn()}
        telegram={false}
        help={vi.fn()}
        query={query}
      />,
    );
  for (const query of ["#weekend", "weekend"]) {
    const v = show(query);
    expect(screen.getByText("#weekend")).toBeTruthy();
    expect(screen.getByText("Rain, finally")).toBeTruthy();
    v.unmount();
  }
  show("#other");
  expect(screen.queryByText("Rain, finally")).toBeNull();
});

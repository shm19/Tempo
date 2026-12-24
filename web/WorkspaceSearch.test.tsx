import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { WorkspaceSearch } from "./WorkspaceSearch";
import type { Item } from "./model";

const item = (
  id: number,
  kind: Item["kind"],
  title: string,
  data: Item["data"],
): Item => ({ id, kind, title, date: "2026-12-14", data });
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(cleanup);
function search(items: Item[], query: string) {
  const select = vi.fn();
  render(
    <WorkspaceSearch
      items={items}
      lists={[]}
      close={vi.fn()}
      select={select}
    />,
  );
  fireEvent.change(screen.getByRole("combobox"), { target: { value: query } });
  return select;
}
it("finds text inside journals, task notes and checklists and shows where it matched", () => {
  const journal = item(1, "journal", "", {
    body: "A long and slow morning, then we walked\nto the Lighthouse before dinner with everyone from work",
  });
  const select = search(
    [
      journal,
      item(2, "task", "Trip", { note: "lighthouse tickets", list: "Soul" }),
      item(3, "task", "Pack", {
        steps: [{ title: "Lighthouse map", done: false }],
      }),
      item(4, "task", "Other", { list: "Soul" }),
    ],
    "lighthouse",
  );
  expect(screen.getAllByRole("option")).toHaveLength(3);
  expect(screen.getByText(/we walked to the Lighthouse before/)).toBeTruthy();
  fireEvent.click(screen.getByText("Journal", { selector: "span" }));
  expect(select).toHaveBeenCalledWith(journal);
});
it("shows at most 50 results per group and says how many there are", () => {
  search(
    Array.from({ length: 80 }, (_, i) => item(i + 1, "task", "Tea " + i, {})),
    "tea",
  );
  expect(screen.getAllByRole("option")).toHaveLength(50);
  expect(screen.getByText(/first 50 of 80/)).toBeTruthy();
});
it("puts title matches ahead of matches inside the text", () => {
  search(
    [
      ...Array.from({ length: 60 }, (_, i) =>
        item(i + 1, "task", "Errand " + i, { note: "buy tea" }),
      ),
      item(99, "task", "Tea", {}),
    ],
    "tea",
  );
  expect(screen.getAllByRole("option")[0].textContent).toContain("Tea");
});

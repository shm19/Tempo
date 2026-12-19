import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { Insights } from "./Insights";
import type { Item } from "./model";

const today = "2026-12-14";
const focus = (id: number, date: string, minutes: number): Item => ({
  id,
  kind: "focus",
  title: "Practice",
  date,
  data: { minutes, time: "10:00" },
});
afterEach(cleanup);

it("fits the focus chart to a rounded top with light minute gridlines", () => {
  const v = render(
    <Insights
      today={today}
      items={[focus(1, today, 95), focus(2, "2026-12-12", 40)]}
      put={vi.fn()}
      edit={vi.fn()}
    />,
  );
  const ticks = [...v.container.querySelectorAll(".insTick")].map(
    (t) => t.textContent,
  );
  expect(ticks).toEqual(["0m", "20m", "40m", "1h", "1h 20m", "1h 40m"]);
  const bar = (name: string) =>
    screen.getByRole("button", { name }).querySelector("i")!.style.height;
  expect(bar("Dec 14 · 1h 35m focus")).toBe(
    "max(4px, calc(var(--insBar) * 0.95))",
  );
  expect(bar("Dec 12 · 40m focus")).toBe("max(4px, calc(var(--insBar) * 0.4))");
  expect(bar("Dec 13 · 0m focus")).toBe("0px");
  expect(v.container.querySelector(".pl")).toBeNull();
});

it("keeps the daily focus chart above the journal mood breakdown", () => {
  render(
    <Insights
      today={today}
      items={[focus(1, today, 95), focus(2, "2026-12-12", 40)]}
      put={vi.fn()}
      edit={vi.fn()}
    />,
  );
  expect(
    screen.getAllByRole("heading").map((h) => h.textContent?.trim()),
  ).toEqual(["Dec 8 – Dec 14, 2026", "Focus time per day", "Mood by tag"]);
  expect(screen.queryByText("Practice")).toBeNull();
});

it("shows the sessions and list totals behind Saturday's 98 minutes", () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const task: Item = {
    id: 10,
    kind: "task",
    date: today,
    title: "Study",
    data: { list: "Career" },
  };
  const saturday = "2026-12-12";
  render(
    <Insights
      today={today}
      put={vi.fn()}
      edit={vi.fn()}
      items={[
        task,
        {
          ...focus(1, saturday, 55),
          title: "Draft",
          data: { minutes: 55, list: "Work", time: "10:00" },
        },
        {
          ...focus(2, saturday, 25),
          title: "Read",
          data: { minutes: 25, taskId: task.id, time: "15:00" },
        },
        { ...focus(3, saturday, 18), title: "Review", data: { minutes: 18 } },
      ]}
    />,
  );
  const bar = screen.getByRole("button", { name: "Dec 12 · 1h 38m focus" });
  bar.focus();
  fireEvent.click(bar);
  const detail = within(screen.getByRole("dialog", { name: "Sat, Dec 12" }));
  expect(detail.getByText("1h 38m focused")).toBeTruthy();
  expect(
    detail.getByRole("heading", { name: "Work" }).parentElement?.textContent,
  ).toBe("Work55m");
  expect(
    detail.getByRole("heading", { name: "Career" }).parentElement?.textContent,
  ).toBe("Career25m");
  expect(
    detail.getByRole("heading", { name: "No list" }).parentElement?.textContent,
  ).toBe("No list18m");
  expect(detail.getByText("Draft")).toBeTruthy();
  fireEvent.click(
    detail.getByRole("button", { name: "Close focus breakdown" }),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(bar);
  fireEvent.click(screen.getByRole("combobox", { name: "Insights list" }));
  fireEvent.click(screen.getByRole("option", { name: "Work" }));
  fireEvent.click(screen.getByRole("button", { name: "Dec 12 · 55m focus" }));
  const filtered = within(screen.getByRole("dialog"));
  expect(filtered.getByText("55m focused")).toBeTruthy();
  expect(filtered.queryByText("Read")).toBeNull();
});

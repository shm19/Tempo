import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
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
    screen.getByRole("img", { name }).querySelector("i")!.style.height;
  expect(bar("Dec 14 · 1h 35m focus")).toBe(
    "max(4px, calc(var(--insBar) * 0.95))",
  );
  expect(bar("Dec 12 · 40m focus")).toBe("max(4px, calc(var(--insBar) * 0.4))");
  expect(bar("Dec 13 · 0m focus")).toBe("0px");
  expect(v.container.querySelector(".pl")).toBeNull();
});

it("shows only the daily focus chart and no sections below it", () => {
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
  ).toEqual(["Dec 8 – Dec 14, 2026", "Focus time per day"]);
  expect(screen.queryByText("Practice")).toBeNull();
});

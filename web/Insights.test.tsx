import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

it("shows the picked day's focus records under the chart", () => {
  render(
    <Insights
      today={today}
      items={[focus(1, today, 95), focus(2, "2026-12-12", 40)]}
      put={vi.fn()}
      edit={vi.fn()}
    />,
  );
  const day = screen.getByRole("button", { name: "Dec 12 · 40m focus" });
  fireEvent.click(day);
  expect(day.getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("heading", { name: "Sat, Dec 12" })).toBeTruthy();
  expect(screen.getByText("Focus · 40m")).toBeTruthy();
});

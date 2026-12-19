import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { MoodByTag } from "./MoodByTag";
import type { Item } from "./model";

const today = "2026-12-19";
const journal = (
  id: number,
  date: string,
  mood: number | undefined,
  ...tags: string[]
): Item => ({
  id,
  kind: "journal",
  title: "Entry",
  date,
  data: { tags, mood },
});

it("groups matching tags and counts each rated entry once per tag", () => {
  render(
    <MoodByTag
      today={today}
      items={[
        journal(1, today, 4, "Workout", "workout", "Home"),
        journal(2, "2026-12-18", 2, "WORKOUT"),
        journal(3, "2026-12-17", undefined, "Workout", "Friends"),
        journal(4, "2026-12-16", 5),
        { ...journal(5, today, 5, "Workout"), kind: "note" },
      ]}
    />,
  );
  const row = within(screen.getByRole("list", { name: "Workout mood counts" }));
  expect(row.getByText("Good").textContent).toBe("Good 1");
  expect(row.getByText("Low").textContent).toBe("Low 1");
  expect(screen.getByText("2 entries")).toBeTruthy();
  expect(screen.getByText("1 entry")).toBeTruthy();
  expect(screen.queryByText("Friends")).toBeNull();
  expect(row.queryByText("Great")).toBeNull();
});

it("switches date ranges without counting entries beyond today", () => {
  render(
    <MoodByTag
      today={today}
      items={[
        journal(1, "2026-11-19", 3, "Outdoors"),
        journal(2, "2026-12-20", 4, "Outdoors"),
      ]}
    />,
  );
  expect(screen.getByText("Okay").textContent).toBe("Okay 1");
  fireEvent.click(screen.getByRole("combobox", { name: "Mood by tag period" }));
  fireEvent.click(screen.getByRole("option", { name: "Last 30 days" }));
  expect(
    screen.getByText(/No journal entries with both a tag and mood/),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("combobox", { name: "Mood by tag period" }));
  fireEvent.click(screen.getByRole("option", { name: "Last 90 days" }));
  expect(screen.getByText("Okay").textContent).toBe("Okay 1");
});

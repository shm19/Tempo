import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { WorkoutProgress } from "./WorkoutProgress";
import type { WorkoutDay, WorkoutMove } from "./workoutData";

const today = "2026-12-19";
const move: WorkoutMove = {
  id: 10,
  kind: "workoutMove",
  date: today,
  title: "Floor press",
  data: { equipment: "dumbbell" },
};
const day = (
  date: string,
  id: number,
  duration?: number,
  completed = true,
): WorkoutDay => ({
  id,
  kind: "workoutDay",
  date,
  title: "Upper body",
  data: {
    completed,
    duration,
    exercises: [
      {
        moveId: move.id,
        name: move.title,
        equipment: "dumbbell",
        sets: [
          { load: 10, reps: 10 },
          { load: 12, reps: 5 },
        ],
      },
    ],
  },
});
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

it("browses months and counts workout days and recorded time", () => {
  render(
    <WorkoutProgress
      days={[
        day(today, 1, 60),
        day("2026-12-10", 2),
        day("2026-12-09", 3, undefined, false),
        day("2026-11-15", 4, 45),
      ]}
      moves={[move]}
      today={today}
      open={vi.fn()}
    />,
  );
  expect(screen.getByRole("heading", { name: "December 2026" })).toBeTruthy();
  expect(screen.getByText("Workout days").parentElement?.textContent).toBe(
    "Workout days2",
  );
  expect(screen.getByText("1 completed workout with no duration")).toBeTruthy();
  click("Previous month");
  expect(screen.getByRole("heading", { name: "November 2026" })).toBeTruthy();
  expect(screen.getByText("Workout time").parentElement?.textContent).toBe(
    "Workout time45m",
  );
  click("This month");
  expect(screen.getByRole("heading", { name: "December 2026" })).toBeTruthy();
});

it("compares reps at the chosen weight and shows every set in session history", () => {
  const open = vi.fn();
  render(
    <WorkoutProgress
      days={[day(today, 1)]}
      moves={[move]}
      today={today}
      open={open}
    />,
  );
  expect(
    screen.getByRole("group", { name: "Working load per session" }).textContent,
  ).toContain("11");
  click("Reps");
  fireEvent.click(screen.getByRole("combobox", { name: "Compare at weight" }));
  fireEvent.click(screen.getByRole("option", { name: "12 kg each" }));
  expect(
    screen.getByRole("group", { name: "Average reps per set" }).textContent,
  ).toContain("5");
  const row = screen.getAllByRole("row").at(-1)!;
  expect(within(row).getByText("10 kg each × 10")).toBeTruthy();
  expect(within(row).getByText("12 kg each × 5")).toBeTruthy();
  fireEvent.click(within(row).getByRole("button"));
  expect(open).toHaveBeenCalledWith(today, move.id);
});

it("keeps historical resistance-band logs separate when a move changes equipment", () => {
  const past = day(today, 1);
  past.data.exercises[0] = {
    moveId: move.id,
    name: "Band press",
    equipment: "band",
    sets: [
      { band: "Light", reps: 4 },
      { band: "Heavy", reps: 8 },
    ],
  };
  render(
    <WorkoutProgress
      days={[past]}
      moves={[move]}
      today={today}
      open={vi.fn()}
    />,
  );
  expect(screen.getByRole("heading", { name: "Band press" })).toBeTruthy();
  fireEvent.click(screen.getByRole("combobox", { name: "Band resistance" }));
  fireEvent.click(screen.getByRole("option", { name: "Heavy" }));
  expect(
    screen.getByRole("group", { name: "Average reps per set" }).textContent,
  ).toContain("8");
  fireEvent.click(screen.getByRole("combobox", { name: "Exercise" }));
  fireEvent.click(
    screen.getByRole("option", { name: "Floor press · Dumbbells" }),
  );
  expect(screen.getByText("No comparable sets in this month.")).toBeTruthy();
});

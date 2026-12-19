import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Confirmations } from "./Feedback";
import { CalendarProvider } from "./CalendarContext";
import type { Draft, Item } from "./model";
import { WorkoutLibrary } from "./WorkoutLibrary";
import type { WorkoutGroup, WorkoutMove } from "./workoutData";

const today = "2026-12-19";
const move: WorkoutMove = {
  id: 10,
  kind: "workoutMove",
  date: today,
  title: "Floor press",
  data: { equipment: "dumbbell" },
};
const other: WorkoutMove = {
  id: 11,
  kind: "workoutMove",
  date: today,
  title: "Band row",
  data: { equipment: "band" },
};
const group: WorkoutGroup = {
  id: 20,
  version: 4,
  kind: "workoutGroup",
  date: "2026-12-01",
  title: "Upper day",
  data: { moveIds: [10], weekdays: [1], repeatFrom: "2026-12-01" },
};

function setup(
  groups: WorkoutGroup[],
  system: "gregorian" | "shamsi" = "gregorian",
) {
  const put = vi.fn(async (value: Item | Draft) => ({ id: 100, ...value }));
  render(
    <CalendarProvider system={system}>
      <Confirmations>
        <WorkoutLibrary
          moves={[move, other]}
          groups={groups}
          today={today}
          put={put}
        />
      </Confirmations>
    </CalendarProvider>,
  );
  return put;
}

afterEach(cleanup);
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

it("saves move membership and recurring weekdays with the existing group version", async () => {
  const put = setup([group]);
  fireEvent.click(screen.getByRole("checkbox", { name: "Include Band row" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Wed" }));
  click("Save group");
  await screen.findByText("Workout group saved.");
  expect(put).toHaveBeenCalledWith(
    expect.objectContaining({
      id: 20,
      version: 4,
      data: { moveIds: [10, 11], weekdays: [1, 3], repeatFrom: today },
    }),
  );
});

it("keeps a saved group's repeat start when only its moves change", async () => {
  const put = setup([group]);
  fireEvent.click(screen.getByRole("checkbox", { name: "Include Band row" }));
  click("Save group");
  await screen.findByText("Workout group saved.");
  expect(put).toHaveBeenCalledWith(
    expect.objectContaining({
      data: { moveIds: [10, 11], weekdays: [1], repeatFrom: "2026-12-01" },
    }),
  );
});

it("prevents two groups from repeating on the same weekday", () => {
  const put = setup([
    group,
    {
      ...group,
      id: 21,
      title: "Another group",
      data: { ...group.data, weekdays: [3] },
    },
  ]);
  fireEvent.click(screen.getByRole("checkbox", { name: "Wed" }));
  click("Save group");
  expect(
    screen.getByText("Wed already assigned to Another group."),
  ).toBeTruthy();
  expect(put).not.toHaveBeenCalled();
});

it("adds a named move with its equipment type", async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const put = setup([]);
  click("New move");
  fireEvent.change(screen.getByLabelText("Move name"), {
    target: { value: "Dumbbell bench press" },
  });
  click("Save move");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(put).toHaveBeenCalledWith({
    date: today,
    title: "Dumbbell bench press",
    kind: "workoutMove",
    data: { equipment: "dumbbell" },
  });
});

it("lists repeat days from the calendar's first weekday", () => {
  const names = (system: "gregorian" | "shamsi") => {
    setup([group], system);
    const labels = within(
      screen.getByRole("group", { name: "Repeat on weekdays" }),
    )
      .getAllByRole("checkbox")
      .map((box) => box.closest("label")?.textContent);
    cleanup();
    return labels;
  };
  expect(names("gregorian")).toEqual([
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
    "Sun",
  ]);
  expect(names("shamsi")).toEqual([
    "Sat",
    "Sun",
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
  ]);
});

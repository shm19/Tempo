import { useRef, useState } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Workout } from "./Workout";
import { CalendarProvider } from "./CalendarContext";
import { Confirmations } from "./Feedback";
import type { Item, Draft } from "./model";

const today = "2026-12-19";
const move: Item = {
  id: 1,
  date: today,
  kind: "workoutMove",
  title: "Floor press",
  data: { equipment: "dumbbell" },
};
const group: Item = {
  id: 2,
  date: today,
  kind: "workoutGroup",
  title: "Upper body",
  data: { moveIds: [1], weekdays: [6], repeatFrom: today },
};
it("logs a repeated workout, saves its duration and totals the completed day", async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const write = vi.fn(async (value: Draft | Item) => ({
    ...value,
    id: "id" in value ? value.id : 3,
    version: 1,
  }));
  function Harness() {
    const [items, setItems] = useState<Item[]>([move, group]);
    const guard = useRef(null);
    return (
      <Confirmations>
        <Workout
          today={today}
          items={items}
          guard={guard}
          put={async (x) => {
            const result = await write(x);
            setItems((previous) => [
              ...previous.filter((i) => i.id !== result.id),
              result,
            ]);
            return result;
          }}
        />
      </Confirmations>
    );
  }
  render(<Harness />);
  expect(screen.getByText("Repeats")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Kg per dumbbell"), {
    target: { value: "15" },
  });
  fireEvent.change(screen.getByLabelText("Repetitions"), {
    target: { value: "10" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Log set" }));
  await waitFor(() => expect(screen.getByText("1 set logged")).toBeTruthy());
  fireEvent.click(screen.getByRole("button", { name: "Finish workout" }));
  const modal = within(screen.getByRole("dialog"));
  fireEvent.change(modal.getByLabelText("Duration (minutes, optional)"), {
    target: { value: "45" },
  });
  fireEvent.click(modal.getByRole("button", { name: "Save session" }));
  await screen.findByRole("button", { name: "Reopen workout" });
  expect(write).toHaveBeenLastCalledWith(
    expect.objectContaining({
      date: today,
      data: expect.objectContaining({
        completed: true,
        duration: 45,
        exercises: [
          {
            moveId: 1,
            name: "Floor press",
            equipment: "dumbbell",
            sets: [{ load: 15, reps: 10 }],
          },
        ],
      }),
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "View progress" }));
  expect(screen.getByText("45m", { exact: false })).toBeTruthy();
});

it.each([
  ["gregorian", 5],
  ["shamsi", 0],
] as const)(
  "starts the training week on the %s calendar's first day",
  (system, index) => {
    render(
      <CalendarProvider system={system}>
        <Workout
          today={today}
          items={[move]}
          guard={{ current: null }}
          put={async (x) => ({ id: 9, version: 1, ...x }) as Item}
        />
      </CalendarProvider>,
    );
    const days = within(screen.getByLabelText("Training week")).getAllByRole(
      "button",
    );
    expect(days).toHaveLength(7);
    expect(days[index].getAttribute("aria-pressed")).toBe("true");
  },
);

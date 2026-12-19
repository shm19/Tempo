import { useRef, useState } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Confirmations } from "./Feedback";
import { Food } from "./FoodPlanner";
import type { Draft, Item } from "./model";

const today = "2026-12-19";
const friday = "2026-12-18";
function setup(initial: Item[] = []) {
  let count = 10;
  const write = vi.fn(async (x: Item | Draft) => ({
    ...x,
    id: "id" in x ? x.id : count++,
    version: 1,
  }));
  function Harness() {
    const [items, set] = useState(initial);
    const guard = useRef(null);
    return (
      <Confirmations>
        <Food
          items={items}
          today={today}
          guard={guard}
          help={vi.fn()}
          put={async (x) => {
            const result = await write(x);
            set((rows) => [
              ...rows.filter((row) => row.id !== result.id),
              result,
            ]);
            return result;
          }}
        />
      </Confirmations>
    );
  }
  render(<Harness />);
  return write;
}
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const fill = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name, { exact: true }), {
    target: { value },
  });
it("opens Friday from its heading and saves past meals and other protein on Friday only", async () => {
  const write = setup([
    {
      id: 1,
      kind: "foodDay",
      title: "Food",
      date: friday,
      data: {
        sources: [],
        lunch: { name: "Lentils", portions: 1, protein: 32, eaten: true },
      },
    },
  ]);
  click(/^Select Friday/);
  const pane = within(
    screen.getByRole("region", { name: "Selected food day" }),
  );
  expect(pane.getByText("Lentils")).toBeTruthy();
  fill("Source", "Yogurt");
  fill("Protein (g)", "18");
  click("Add protein");
  await waitFor(() => expect(pane.getAllByText(/50 g/)).toHaveLength(1));
  expect(write).toHaveBeenCalledWith(
    expect.objectContaining({ id: 1, date: friday }),
  );
  click("Today");
  expect(pane.queryByText(/Yogurt/)).toBeNull();
  expect(pane.getAllByText("0 g")).toHaveLength(1);
});
it("keeps planned protein out of the eaten total until the meal is marked eaten", async () => {
  setup();
  click(/^Plan lunch on Saturday/);
  fill("Meal name", "Pasta");
  fill("Protein total (g)", "24");
  click("Save meal");
  await screen.findByRole("button", { name: "Mark eaten" });
  const pane = within(
    screen.getByRole("region", { name: "Selected food day" }),
  );
  expect(pane.getByText("0 g")).toBeTruthy();
  click("Mark eaten");
  await waitFor(() => expect(pane.getByText("24 g")).toBeTruthy());
});

it("scales a recorded meal's protein when its portions change", async () => {
  const write = setup([
    {
      id: 1,
      kind: "foodDay",
      title: "Food",
      date: friday,
      data: {
        sources: [],
        lunch: { name: "Lentils", portions: 1, protein: 32, eaten: true },
      },
    },
  ]);
  click(/^Edit lunch on Friday/);
  fill("Portions", "1.5");
  click("Save meal");
  await waitFor(() =>
    expect(write).toHaveBeenCalledWith(
      expect.objectContaining({
        date: friday,
        data: expect.objectContaining({
          lunch: expect.objectContaining({ portions: 1.5, protein: 48 }),
        }),
      }),
    ),
  );
});

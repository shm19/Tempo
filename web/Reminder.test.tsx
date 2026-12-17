import { render, fireEvent, waitFor } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { Reminder } from "./Reminder";
import type { Item } from "./model";

it("chimes once per task reminder and stays quiet when muted", async () => {
  const start = vi.fn();
  const gain = {
    connect: vi.fn(),
    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
  };
  class FakeAudio {
    state = "suspended";
    async resume() {
      this.state = "running";
    }
    createOscillator() {
      return {
        start,
        stop: vi.fn(),
        connect: () => gain,
        frequency: { value: 0 },
      };
    }
    createGain() {
      return gain;
    }
  }
  vi.stubGlobal("AudioContext", FakeAudio);
  try {
    const today = "2026-12-15";
    const task: Item = {
      kind: "task",
      id: 31,
      date: today,
      title: "Plan",
      data: { reminder: today + "T00:00" },
    };
    const props = { today, items: [task], put: vi.fn(), edit: vi.fn() };
    const screen = render(<Reminder {...props} />);
    expect(start).not.toHaveBeenCalled();
    localStorage.setItem("tempo-chime", "on");
    screen.rerender(<Reminder {...props} items={[{ ...task }]} />);
    screen.rerender(<Reminder {...props} items={[{ ...task }]} />);
    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    fireEvent.keyDown(window, { key: "a" });
    expect(start).toHaveBeenCalledTimes(1);
    screen.rerender(<Reminder {...props} items={[{ ...task, id: 32 }]} />);
    expect(start).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  }
});

it("shows the spending reminder after its time only while today is not added", () => {
  const today = "2026-12-15";
  const prefs = (at: string): Item => ({
    kind: "settings",
    id: 1,
    date: today,
    title: "Preferences",
    data: { reminder: "", spendingReminder: at },
  });
  const spent: Item = {
    kind: "expense",
    id: 2,
    date: today,
    title: "Tea",
    data: { amount: 100, category: "Other" },
  };
  const addToday = vi.fn();
  const props = { today, put: vi.fn(), edit: vi.fn(), addToday };
  const screen = render(<Reminder {...props} items={[prefs("23:59")]} />);
  expect(screen.queryByRole("status")).toBeNull();
  screen.rerender(<Reminder {...props} items={[prefs("00:00"), spent]} />);
  expect(screen.queryByRole("status")).toBeNull();
  screen.rerender(<Reminder {...props} items={[prefs("00:00")]} />);
  fireEvent.click(screen.getByText(/spending isn’t added yet/));
  expect(addToday).toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText("Dismiss reminder"));
  expect(screen.queryByRole("status")).toBeNull();
});

it("keeps a dismissed spending reminder hidden after remount and hides without addToday", () => {
  sessionStorage.clear();
  const today = "2026-12-15";
  const items: Item[] = [
    {
      kind: "settings",
      id: 1,
      date: today,
      title: "Preferences",
      data: { reminder: "", spendingReminder: "00:00" },
    },
  ];
  const props = { today, items, put: vi.fn(), edit: vi.fn() };
  const first = render(<Reminder {...props} addToday={vi.fn()} />);
  expect(first.queryByRole("status")).not.toBeNull();
  first.unmount();
  expect(render(<Reminder {...props} />).queryByRole("status")).toBeNull();
  const again = render(<Reminder {...props} addToday={vi.fn()} />);
  fireEvent.click(again.getByLabelText("Dismiss reminder"));
  again.unmount();
  expect(
    render(<Reminder {...props} addToday={vi.fn()} />).queryByRole("status"),
  ).toBeNull();
  sessionStorage.clear();
});

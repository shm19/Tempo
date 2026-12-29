import { setClockZone } from "./clock";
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

it("ignores a stored spending reminder time", () => {
  const today = "2026-12-15";
  const settings: Item = {
    kind: "settings",
    id: 1,
    date: today,
    title: "Preferences",
    data: { reminder: "", spendingReminder: "00:00" } as Item["data"],
  };
  const props = { today, put: vi.fn(), edit: vi.fn() };
  const screen = render(<Reminder {...props} items={[settings]} />);
  expect(screen.queryByRole("status")).toBeNull();
});

it("keeps a dismissed reminder dismissed after leaving and returning", () => {
  const today = "2026-12-15";
  const items: Item[] = [
    {
      kind: "task",
      id: 31,
      date: today,
      title: "Plan",
      data: { reminder: today + "T00:00" },
    },
    { kind: "journal", id: 32, date: today, title: "", data: { body: "" } },
  ];
  const props = { today, items, put: vi.fn(), edit: vi.fn() };
  const first = render(<Reminder {...props} />);
  fireEvent.click(first.getByLabelText("Dismiss reminder"));
  expect(first.queryByRole("status")).toBeNull();
  first.unmount();
  const next = render(<Reminder {...props} />);
  expect(next.queryByRole("status")).toBeNull();
  sessionStorage.clear();
});

it("reads the new time as soon as the time zone changes", () => {
  const now = new Date("2026-12-29T22:00:00Z");
  vi.useFakeTimers({ now });
  try {
    const items: Item[] = [
      {
        kind: "task",
        id: 41,
        date: "2026-12-30",
        title: "Evening call",
        data: { reminder: "2026-12-30T20:00" },
      },
    ];
    const props = { items, put: vi.fn(), edit: vi.fn() };
    setClockZone("Pacific/Pago_Pago");
    const screen = render(<Reminder {...props} today="2026-12-29" />);
    setClockZone("Pacific/Kiritimati");
    screen.rerender(<Reminder {...props} today="2026-12-30" />);
    expect(screen.queryByText("Evening call")).toBeNull();
    vi.setSystemTime(new Date("2026-12-30T06:00:00Z"));
    screen.rerender(<Reminder {...props} today="2026-12-30" />);
    expect(screen.container.textContent).toContain("Evening call");
  } finally {
    setClockZone("");
    vi.useRealTimers();
  }
});

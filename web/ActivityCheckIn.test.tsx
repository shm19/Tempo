import {
  render,
  act,
  fireEvent,
  screen,
  cleanup,
} from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { ActivityCheckIn, ActivityCheckInOptions } from "./ActivityCheckIn";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});
it("opts in, skips without logging and opens only the previous hour across midnight", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 16, 22, 59, 50));
  const edit = vi.fn((_, opened?: () => void) => opened?.());
  const ui = (
    <>
      <ActivityCheckInOptions edit={edit} />
      <ActivityCheckIn edit={edit} />
    </>
  );
  const view = render(ui);
  expect(screen.queryByText("Skip")).toBeNull();
  fireEvent.click(screen.getByLabelText("Hourly check-in"));
  act(() => vi.advanceTimersByTime(15000));
  fireEvent.click(screen.getByText("Skip"));
  expect(edit).not.toHaveBeenCalled();
  view.unmount();
  render(ui);
  expect(screen.queryByText("Skip")).toBeNull();
  act(() => vi.advanceTimersByTime(3600000));
  fireEvent.click(screen.getByText("Log"));
  expect(edit).toHaveBeenCalledWith(
    {
      kind: "activity",
      title: "",
      date: "2026-12-16",
      data: { time: "23:00", minutes: 60, list: "Inbox" },
    },
    expect.any(Function),
  );
  expect(screen.queryByText("Skip")).toBeNull();
  act(() => vi.advanceTimersByTime(3600000));
  expect(screen.getByText("Skip")).toBeTruthy();
  act(() => vi.advanceTimersByTime(300000));
  expect(screen.queryByText("Skip")).toBeNull();
  fireEvent.click(screen.getByLabelText("Hourly check-in"));
  act(() => vi.advanceTimersByTime(3300000));
  expect(screen.queryByText("Skip")).toBeNull();
});

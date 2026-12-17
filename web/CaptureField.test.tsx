import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CaptureField } from "./CaptureField";

function Harness({ submit }: { submit: () => unknown }) {
  const [value, set] = useState("milk");
  return (
    <CaptureField
      value={value}
      set={set}
      submit={submit}
      label="Add thing"
      placeholder="Add thing"
      hint="A hint"
      trailing={<span>chip</span>}
    />
  );
}

it("adds on Enter, keeps focus, ignores composing Enter, and adds once on a double Enter", async () => {
  let release = () => {};
  const submit = vi.fn(
    () => new Promise<void>((resolve) => (release = resolve)),
  );
  render(<Harness submit={submit} />);
  const input = screen.getByLabelText("Add thing");
  input.focus();
  fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
  expect(submit).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: "Enter" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(submit).toHaveBeenCalledTimes(1);
  release();
  await Promise.resolve();
  await Promise.resolve();
  fireEvent.keyDown(input, { key: "Enter" });
  expect(submit).toHaveBeenCalledTimes(2);
  expect(document.activeElement).toBe(input);
});

it("renders the trailing slot and describes the input with the hint", () => {
  render(<Harness submit={vi.fn()} />);
  expect(screen.getByText("chip")).toBeTruthy();
  const hint = screen.getByText("A hint");
  expect(
    screen.getByLabelText("Add thing").getAttribute("aria-describedby"),
  ).toBe(hint.id);
});

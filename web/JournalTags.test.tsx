import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { JournalTags } from "./JournalTags";

afterEach(cleanup);

function show(initial: string[] = []) {
  const changed = vi.fn();
  function Tags() {
    const [tags, setTags] = useState(initial);
    return (
      <JournalTags
        tags={tags}
        change={(value) => {
          changed(value);
          setTags(value);
        }}
      />
    );
  }
  render(<Tags />);
  return changed;
}

function type(value: string) {
  const input = screen.getByRole("combobox", { name: "New tag" });
  fireEvent.change(input, { target: { value } });
  return input;
}

it("adds a trimmed tag with Enter without submitting its enclosing form", () => {
  const changed = show(["Family"]);
  const input = type("  Long walks  ");
  expect(fireEvent.keyDown(input, { key: "Enter" })).toBe(false);
  expect(changed).toHaveBeenCalledWith(["Family", "Long walks"]);
  expect(input).toHaveProperty("value", "");
  fireEvent.click(screen.getByRole("button", { name: "Remove tag Family" }));
  expect(changed).toHaveBeenLastCalledWith(["Long walks"]);
});

it("rejects duplicate and overlong tags, and accepts a valid replacement", () => {
  const changed = show(["Family"]);
  const add = () =>
    fireEvent.click(screen.getByRole("button", { name: "Add tag" }));
  type("fAMily");
  add();
  expect(screen.getByRole("status").textContent).toContain("already");
  type("😃".repeat(33));
  add();
  expect(screen.getByRole("status").textContent).toContain("32 characters");
  expect(changed).not.toHaveBeenCalled();
  type("😃".repeat(32));
  add();
  expect(changed).toHaveBeenCalledWith(["Family", "😃".repeat(32)]);
});

it("enables another tag when an entry at the limit loses one", () => {
  show(Array.from({ length: 12 }, (_, index) => "Tag " + index));
  const input = screen.getByRole<HTMLInputElement>("combobox", {
    name: "New tag",
  });
  expect(input.disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Remove tag Tag 0" }));
  expect(input.disabled).toBe(false);
});

it("strips a leading # and adds on comma", () => {
  const changed = show();
  const input = type("#Weekend");
  expect(fireEvent.keyDown(input, { key: "," })).toBe(false);
  expect(changed).toHaveBeenCalledWith(["Weekend"]);
  expect(screen.getByText("#Weekend")).toBeTruthy();
  type("##weekend");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(changed).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("status").textContent).toContain("already");
});

it("removes the last tag with Backspace only on an empty input", () => {
  const changed = show(["a", "b"]);
  const input = type("x");
  fireEvent.keyDown(input, { key: "Backspace" });
  expect(changed).not.toHaveBeenCalled();
  type("");
  fireEvent.keyDown(input, { key: "Backspace" });
  expect(changed).toHaveBeenCalledWith(["a"]);
  expect(screen.getByRole("status").textContent).toBe("Removed tag b");
});

it("keeps the status region mounted and normalizes tags to NFC", () => {
  const changed = show(["caf\u00e9"]);
  expect(screen.getByRole("status").textContent).toBe("");
  type("cafe\u0301");
  fireEvent.keyDown(screen.getByRole("combobox", { name: "New tag" }), {
    key: "Enter",
  });
  expect(changed).not.toHaveBeenCalled();
  expect(screen.getByRole("status").textContent).toBe(
    "This tag is already on the entry.",
  );
  type("nai\u0308ve");
  fireEvent.keyDown(screen.getByRole("combobox", { name: "New tag" }), {
    key: "Enter",
  });
  expect(changed).toHaveBeenCalledWith(["caf\u00e9", "na\u00efve"]);
});

it("suggests known tags that are not on the entry", () => {
  const { container } = render(
    <JournalTags tags={["Home"]} known={["home", "Gym"]} change={vi.fn()} />,
  );
  const values = [...container.querySelectorAll("option")].map((o) => o.value);
  expect(values).toEqual(["Gym"]);
});

it("adds a typed tag on blur", () => {
  const changed = show();
  const input = type("Calm");
  input.focus();
  fireEvent.blur(input);
  expect(changed).toHaveBeenCalledWith(["Calm"]);
});

it("splits pasted text on commas into separate tags", () => {
  const changed = show(["Family"]);
  const input = type("#weekend, Trip,,family");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(changed).not.toHaveBeenCalled();
  expect(screen.getByText("This tag is already on the entry.")).toBeTruthy();
  type("#weekend, Trip,,");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(changed).toHaveBeenLastCalledWith(["Family", "weekend", "Trip"]);
});

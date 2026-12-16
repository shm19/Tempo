import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Dropdown } from "./Dropdown";

const options = ["Inbox", "Work", "Walk"].map((label) => ({
  value: label.toLowerCase(),
  label,
}));
const picker = () => screen.getByRole("combobox", { name: "Task list" });
it("opens, tracks a keyboard cursor and commits only on Enter", () => {
  const onChange = vi.fn();
  render(
    <Dropdown
      label="Task list"
      value="inbox"
      options={options}
      onChange={onChange}
    />,
  );
  const trigger = picker();
  const key = (key: string) => fireEvent.keyDown(trigger, { key });
  const active = () =>
    document.getElementById(trigger.getAttribute("aria-activedescendant") || "")
      ?.textContent;
  key("Enter");
  expect(active()).toBe("Inbox");
  key("End");
  expect(active()).toBe("Walk");
  key("Home");
  expect(active()).toBe("Inbox");
  key("ArrowDown");
  expect(active()).toBe("Work");
  key("ArrowUp");
  expect(active()).toBe("Inbox");
  key("w");
  key("a");
  expect(active()).toBe("Walk");
  expect(onChange).not.toHaveBeenCalled();
  key("Enter");
  expect(onChange).toHaveBeenCalledWith("walk");
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(document.activeElement).toBe(trigger);
});
it("cancels on Escape or outside press without submitting a surrounding form", () => {
  const onChange = vi.fn(),
    submit = vi.fn((e) => e.preventDefault());
  render(
    <form onSubmit={submit}>
      <label>
        Task list
        <Dropdown
          compact
          label="Task list"
          value="work"
          options={options}
          onChange={onChange}
        />
      </label>
    </form>,
  );
  const trigger = picker();
  fireEvent.click(trigger);
  expect(screen.getByRole("option", { selected: true }).textContent).toBe(
    "Work",
  );
  fireEvent.keyDown(trigger, { key: "Home" });
  expect(fireEvent.keyDown(trigger, { key: "Escape" })).toBe(false);
  expect(screen.queryByRole("listbox")).toBeNull();
  fireEvent.click(trigger);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: "Walk" }));
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(onChange).toHaveBeenCalledWith("walk");
  expect(submit).not.toHaveBeenCalled();
});
it("keeps a disabled icon picker closed", () => {
  const change = vi.fn();
  render(
    <Dropdown
      disabled
      iconOnly
      label="Priority"
      options={[{ label: "High", value: "high", icon: <span /> }]}
      value="high"
      onChange={change}
    />,
  );
  const disabled = screen.getByRole("combobox", { name: "Priority" });
  expect(disabled.hasAttribute("disabled")).toBe(true);
  fireEvent.click(disabled);
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(change).not.toHaveBeenCalled();
});
it.each(["disabled", "empty"])(
  "keeps a %s picker closed after restoring availability",
  (mode) => {
    const props = {
      label: "Task list",
      value: "work",
      options,
      onChange: vi.fn(),
      compact: true,
      iconOnly: true,
    };
    const { rerender } = render(<Dropdown {...props} />);
    const trigger = picker();
    expect(
      document.getElementById(trigger.getAttribute("aria-describedby")!)
        ?.textContent,
    ).toBe("Work");
    fireEvent.click(trigger);
    expect(screen.getByRole("listbox")).toBeTruthy();
    rerender(
      <Dropdown
        {...props}
        disabled={mode === "disabled"}
        options={mode === "empty" ? [] : options}
      />,
    );
    expect(screen.queryByRole("listbox")).toBeNull();
    rerender(<Dropdown {...props} />);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  },
);
it("keeps focus on the trigger during internal scroll and closes on page scroll", () => {
  render(
    <Dropdown
      label="Task list"
      value="work"
      options={options}
      onChange={vi.fn()}
    />,
  );
  const trigger = picker();
  trigger.focus();
  fireEvent.click(trigger);
  fireEvent.scroll(screen.getByRole("listbox"));
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(trigger);
  fireEvent.scroll(document);
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});

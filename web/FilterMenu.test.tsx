import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  FilterChoice,
  FilterMenu,
  FilterSection,
  useStoredList,
} from "./FilterMenu";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

function Menu() {
  const [value, set] = useState("");
  return (
    <>
      <button>Outside</button>
      <FilterMenu label="Filter things" summary="">
        <FilterSection
          title="Kinds"
          options={[{ value: "a", label: "A" }]}
          picked={["a"]}
          change={() => {}}
        />
        <FilterChoice
          title="Priority"
          options={[
            { value: "3", label: "High" },
            { value: "2", label: "Medium" },
          ]}
          value={value}
          change={set}
        />
      </FilterMenu>
    </>
  );
}
const button = () => screen.getByRole("button", { name: /^Filter/ });

it("opens as a dialog, focuses the first control, and Esc returns focus to the button", () => {
  render(<Menu />);
  expect(button().getAttribute("aria-haspopup")).toBe("dialog");
  fireEvent.click(button());
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Clear" }),
  );
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(button());
});

it("closes when focus leaves the menu", () => {
  render(<Menu />);
  fireEvent.click(button());
  fireEvent.blur(screen.getByRole("checkbox"), {
    relatedTarget: screen.getByRole("button", { name: "Outside" }),
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("single-select section defaults to Any and ticks one choice", () => {
  render(<Menu />);
  fireEvent.click(button());
  const radio = (name: string) =>
    screen.getByRole("radio", { name }) as HTMLInputElement;
  expect(radio("Any").checked).toBe(true);
  fireEvent.click(radio("High"));
  expect(radio("High").checked).toBe(true);
  expect(radio("Any").checked).toBe(false);
  fireEvent.click(radio("Any"));
  expect(radio("Any").checked).toBe(true);
});

it("stored list drops unknown names and survives a failing storage write", () => {
  localStorage.setItem("k", JSON.stringify(["a", "gone"]));
  let saved: (next: string[]) => void = () => {};
  function Probe() {
    const [list, save] = useStoredList("k", ["a", "b"]);
    saved = save;
    return <p>{list.join(",")}</p>;
  }
  render(<Probe />);
  expect(screen.getByText("a")).toBeTruthy();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error("full");
  });
  expect(() => saved(["b"])).not.toThrow();
});

it("uses the shared secondary button, and the primary one while a filter is on", () => {
  const { rerender } = render(
    <FilterMenu label="Filter things" summary="">
      <span />
    </FilterMenu>,
  );
  expect(button().className).toBe("filterBtn secondary");
  rerender(
    <FilterMenu label="Filter things" summary="Overdue">
      <span />
    </FilterMenu>,
  );
  expect(button().className).toBe("filterBtn primary");
});

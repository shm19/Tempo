import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Confirmations, useConfirm } from "./Feedback";

HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};

function Ask({ action }: { action: "Delete" | "Discard" }) {
  const ask = useConfirm();
  return (
    <button
      onClick={() =>
        ask({ action, title: "Sure?", description: "Gone.", accept: vi.fn() })
      }
    >
      Ask
    </button>
  );
}

it.each([
  ["Delete", "primary danger", true],
  ["Discard", "secondary danger", false],
] as const)(
  "shows a plain %s confirmation with a %s button",
  (action, className, icon) => {
    render(
      <Confirmations>
        <Ask action={action} />
      </Confirmations>,
    );
    fireEvent.click(screen.getByText("Ask"));
    const dialog = screen.getByRole("alertdialog", { hidden: true });
    expect(dialog.querySelector(".decisionIcon")).toBeNull();
    const yes = screen.getByRole("button", { name: action });
    expect(yes.className).toBe(className);
    expect(!!yes.querySelector("svg")).toBe(icon);
  },
);

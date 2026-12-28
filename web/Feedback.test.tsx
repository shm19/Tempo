import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Alert, Confirmations, useConfirm } from "./Feedback";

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
    expect(document.activeElement).toBe(dialog);
    const yes = screen.getByRole("button", { name: action });
    expect(yes.className).toBe(className);
    expect(!!yes.querySelector("svg")).toBe(icon);
  },
);

it("floats a dismissible alert in the shared host, never inside the page layout", () => {
  const page = (open: boolean) => (
    <>
      <section data-testid="page">
        {open && <Alert dismiss={vi.fn()}>Added 60</Alert>}
        <Alert error>Could not save</Alert>
      </section>
      <div className="alerts" />
    </>
  );
  const { container, rerender } = render(page(false));
  rerender(page(true));
  expect(container.querySelector(".alerts")?.textContent).toBe("Added 60");
  expect(screen.getByTestId("page").textContent).toBe("Could not save");
});

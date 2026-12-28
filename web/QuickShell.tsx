import { useRef, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";
import { useDialog } from "./useDialog";

export function QuickShell({
  title,
  saving,
  pending,
  input,
  close,
  children,
}: {
  title: string;
  saving: string;
  pending: boolean;
  input: RefObject<HTMLInputElement | null>;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useDialog(input);
  const menuEscape = useRef(false);
  function dismiss() {
    if (!pending) close();
  }
  return (
    <dialog
      className="quickDialog"
      ref={dialog}
      aria-label={title}
      onKeyDownCapture={(e) => {
        if (
          e.key === "Escape" &&
          dialog.current?.querySelector(
            '[aria-expanded="true"]:is([role="combobox"], [aria-haspopup="dialog"])',
          )
        ) {
          menuEscape.current = true;
          setTimeout(() => (menuEscape.current = false));
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (!menuEscape.current) dismiss();
      }}
    >
      <div className="flex">
        <h2 className="grow">{title}</h2>
        <button
          className="iconButton"
          aria-label={"Close " + title.toLowerCase()}
          disabled={pending}
          onClick={dismiss}
        >
          <X />
        </button>
      </div>
      {children}
      <small className="quickFoot">
        {pending ? (
          saving
        ) : (
          <>
            <span>
              <kbd>Enter</kbd> save
            </span>
            <span>
              <kbd>Esc</kbd> cancel
            </span>
          </>
        )}
      </small>
    </dialog>
  );
}

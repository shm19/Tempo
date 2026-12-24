import { useDialog } from "./useDialog";
import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { CircleAlert, CircleCheck, Trash2, X } from "lucide-react";
import "./Feedback.css";

type Decision = {
  action: "Discard" | "Delete";
  title: string;
  description: string;
  accept: () => void;
};
const Confirm = createContext<(decision: Decision) => void>(() => {
  throw Error("Mount Confirmations before requesting a decision");
});
export const useConfirm = () => useContext(Confirm);
export function Confirmations({ children }: { children: ReactNode }) {
  const [decision, ask] = useState<Decision>();
  return (
    <Confirm.Provider value={ask}>
      {children}
      {decision && (
        <Confirmation decision={decision} close={() => ask(undefined)} />
      )}
    </Confirm.Provider>
  );
}
function Confirmation({
  decision,
  close,
}: {
  decision: Decision;
  close: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const ref = useDialog(cancel);
  return (
    <dialog
      ref={ref}
      className="confirmation"
      role="alertdialog"
      aria-labelledby="decisionTitle"
      aria-describedby="decisionBody"
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <h2 id="decisionTitle">{decision.title}</h2>
      <p id="decisionBody">{decision.description}</p>
      <div className="decisionActions">
        <button
          ref={cancel}
          type="button"
          className="secondary"
          onClick={close}
        >
          Cancel
        </button>
        <button
          type="button"
          className={
            decision.action === "Delete" ? "primary danger" : "secondary danger"
          }
          onClick={() => {
            close();
            decision.accept();
          }}
        >
          {decision.action === "Delete" && <Trash2 />}
          {decision.action}
        </button>
      </div>
    </dialog>
  );
}
export function Alert({
  children,
  error = false,
  dismiss,
}: {
  children: ReactNode;
  error?: boolean;
  dismiss?: () => void;
}) {
  const host = dismiss && document.querySelector(".alerts");
  const alert = (
    <div
      className={"feedback" + (dismiss ? " floating" : "")}
      role={error ? "alert" : "status"}
    >
      {error ? <CircleAlert /> : <CircleCheck />}
      <span>{children}</span>
      {dismiss && (
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={dismiss}
        >
          <X />
        </button>
      )}
    </div>
  );
  return host ? createPortal(alert, host) : alert;
}

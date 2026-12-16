import { useRef } from "react";
import { useDialog } from "./useDialog";

export function useQuickDialog() {
  const input = useRef<HTMLInputElement>(null);
  const dialog = useDialog(input);
  return { dialog, input };
}

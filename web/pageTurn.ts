import { useState } from "react";

type Turn = { route: string; flip?: "a" | "b"; dir?: "back" | "forward" };

export function usePageTurn(route: string, order: string[]) {
  const [turn, setTurn] = useState<Turn>({ route });
  if (turn.route === route) return turn;
  const from = order.indexOf(turn.route);
  const to = order.indexOf(route);
  const next: Turn = {
    route,
    flip: turn.flip === "a" ? "b" : "a",
    dir: from >= 0 && to >= 0 && to < from ? "back" : "forward",
  };
  setTurn(next);
  return next;
}

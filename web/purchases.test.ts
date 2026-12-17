import { expect, it } from "vitest";
import { money } from "./purchases";

it("shows two decimals for fractional amounts and none for whole amounts", () => {
  expect([4460, 1450, 1498, 5].map(money)).toEqual([
    "44.60",
    "14.50",
    "14.98",
    "0.05",
  ]);
  expect([2900, 60000, 12500000, 0].map(money)).toEqual([
    "29",
    "600",
    "125,000",
    "0",
  ]);
});

import type { Draft, Item } from "./model";

export const preference = (items: Item[], today: string): Item | Draft =>
  items.find((x) => x.kind === "settings") || {
    kind: "settings",
    title: "Preferences",
    date: today,
    data: { reminder: "22:00", breakMinutes: 90 },
  };

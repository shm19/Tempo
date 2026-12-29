import { dayKey, type Item } from "./model";

let zone = "";
export const clockZone = () => zone;

export function zoneOk(name: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

export function setClockZone(name: string) {
  zone = name;
}

export function zoneOf(items: Item[]) {
  const name = items.find((x) => x.kind === "settings")?.data.timeZone ?? "";
  return name && zoneOk(name) ? name : "";
}

export const macZone = () =>
  new Intl.DateTimeFormat().resolvedOptions().timeZone;

export function wall(instant = new Date(), name = zone) {
  if (!name)
    return {
      date: dayKey(instant),
      time: instant.toTimeString().slice(0, 5),
    };
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: name,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((x) => x.type === type)?.value ?? "";
  return {
    date: [part("year"), part("month"), part("day")].join("-"),
    time: part("hour") + ":" + part("minute"),
  };
}

export const todayKey = () => wall().date;
export const timeNow = () => wall().time;

export function wallNow() {
  if (!zone) return new Date();
  const { date, time } = wall();
  return new Date(date + "T" + time);
}

export function instantOf(date: string, time: string, name: string) {
  const goal = Date.parse(date + "T" + time + "Z");
  let at = goal;
  for (let i = 0; i < 2; i++) {
    const seen = wall(new Date(at), name);
    at += goal - Date.parse(seen.date + "T" + seen.time + "Z");
  }
  return new Date(at);
}

const place = (name: string) => {
  const [area, ...rest] = name.split("/");
  return rest.length
    ? rest.reverse().join(", ").replaceAll("_", " ") + " · " + area
    : area;
};

export function zoneOptions(saved: string) {
  const names = new Set(Intl.supportedValuesOf("timeZone"));
  if (saved) names.add(saved);
  return [
    { value: "", label: "Same as this Mac (" + place(macZone()) + ")" },
    ...[...names]
      .map((value) => ({ value, label: place(value) }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];
}

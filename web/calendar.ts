import { shift, type Item } from "./model";
export type CalendarSystem = "gregorian" | "shamsi";
export type DayFormat = {
  weekday?: "short" | "long";
  month?: "short" | "long";
  day?: "numeric";
  year?: "numeric";
};
type Parts = { y: number; m: number; d: number };
export const shamsiMonths = [
  "Farvardin",
  "Ordibehesht",
  "Khordad",
  "Tir",
  "Mordad",
  "Shahrivar",
  "Mehr",
  "Aban",
  "Azar",
  "Dey",
  "Bahman",
  "Esfand",
];
const breaks = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192,
  2262, 2324, 2394, 2456, 3178,
];
const div = (a: number, b: number) => ~~(a / b);
const mod = (a: number, b: number) => a - ~~(a / b) * b;
function jalaliYear(jy: number) {
  const gy = jy + 621;
  let leapJ = -14,
    previous = breaks[0],
    jump = 0,
    n = 0;
  for (let i = 1; i < breaks.length; i++) {
    const next = breaks[i];
    jump = next - previous;
    if (jy < next) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    previous = next;
  }
  n = jy - previous;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}
function toJdn(gy: number, gm: number, gd: number) {
  const d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
}
function fromJdn(jdn: number): Parts {
  let j = 4 * jdn + 139361631;
  j += div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const d = div(mod(i, 153), 5) + 1;
  const m = mod(div(i, 153), 12) + 1;
  return { y: div(j, 1461) - 100100 + div(8 - m, 6), m, d };
}
export function toJalali(gy: number, gm: number, gd: number): Parts {
  const jdn = toJdn(gy, gm, gd);
  let jy = fromJdn(jdn).y - 621;
  const r = jalaliYear(jy);
  let k = jdn - toJdn(r.gy, 3, r.march);
  if (k >= 0) {
    if (k <= 185) return { y: jy, m: 1 + div(k, 31), d: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { y: jy, m: 7 + div(k, 30), d: mod(k, 30) + 1 };
}
export function toGregorian(jy: number, jm: number, jd: number): Parts {
  const r = jalaliYear(jy);
  return fromJdn(
    toJdn(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1,
  );
}
export const jalaliLeap = (jy: number) => jalaliYear(jy).leap === 0;
export const jalaliMonthLength = (jy: number, jm: number) =>
  jm <= 6 ? 31 : jm <= 11 ? 30 : jalaliLeap(jy) ? 30 : 29;
const gregorianLength = (y: number, m: number) =>
  new Date(Date.UTC(y, m, 0)).getUTCDate();
const pad = (n: number, size: number) => String(n).padStart(size, "0");
const iso = ({ y, m, d }: Parts) =>
  pad(y, 4) + "-" + pad(m, 2) + "-" + pad(d, 2);
const gregorian = (day: string): Parts => ({
  y: Number(day.slice(0, 4)),
  m: Number(day.slice(5, 7)),
  d: Number(day.slice(8, 10)),
});
const keyParts = (key: string) => ({
  y: Number(key.slice(0, 4)),
  m: Number(key.slice(5, 7)),
});
export const weekdayOf = (day: string) => {
  const g = gregorian(day);
  return (toJdn(g.y, g.m, g.d) + 1) % 7;
};
const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function makeCalendar(system: CalendarSystem) {
  const shamsi = system === "shamsi";
  const parts = (day: string): Parts => {
    const g = gregorian(day);
    return shamsi ? toJalali(g.y, g.m, g.d) : g;
  };
  const build = (y: number, m: number, d: number) =>
    iso(shamsi ? toGregorian(y, m, d) : { y, m, d });
  const dayOfMonth = (day: string) => parts(day).d;
  const monthKey = (day: string) => {
    const p = parts(day);
    return pad(p.y, 4) + "-" + pad(p.m, 2);
  };
  const monthDays = (key: string) => {
    const { y, m } = keyParts(key);
    return shamsi ? jalaliMonthLength(y, m) : gregorianLength(y, m);
  };
  const monthStart = (key: string) => {
    const { y, m } = keyParts(key);
    return build(y, m, 1);
  };
  const monthEnd = (key: string) => {
    const { y, m } = keyParts(key);
    return build(y, m, monthDays(key));
  };
  const shiftMonth = (key: string, by: number) => {
    const { y, m } = keyParts(key);
    const total = y * 12 + m - 1 + by;
    return pad(div(total, 12), 4) + "-" + pad(mod(total, 12) + 1, 2);
  };
  function formatDay(
    day: string,
    opts: DayFormat = { weekday: "short", month: "short", day: "numeric" },
  ) {
    const native = new Date(day + "T12:00:00");
    if (!shamsi) return native.toLocaleDateString("en-US", opts);
    const weekday = opts.weekday
      ? native.toLocaleDateString("en-US", { weekday: opts.weekday })
      : "";
    const p = parts(day);
    const date = [
      opts.month ? shamsiMonths[p.m - 1] : "",
      opts.day ? String(p.d) : "",
    ]
      .filter(Boolean)
      .join(" ");
    const withYear = opts.year
      ? opts.day && date
        ? date + ", " + p.y
        : [date, p.y].filter(Boolean).join(" ")
      : date;
    return weekday && withYear
      ? weekday + ", " + withYear
      : weekday || withYear;
  }
  const longDate = (day: string) =>
    formatDay(day, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  const monthLabel = (key: string, opts: DayFormat = { month: "long" }) =>
    formatDay(monthStart(key), { year: "numeric", ...opts });
  const weekOffset = (day: string, gregorianFirst = 1) =>
    mod(weekdayOf(day) - (shamsi ? 6 : gregorianFirst) + 7, 7);
  const weekdayLabels = (gregorianFirst = 1) => {
    const first = shamsi ? 6 : gregorianFirst;
    return Array.from({ length: 7 }, (_, i) => names[(first + i) % 7]);
  };
  const weekdayIndexes = (gregorianFirst = 0) => {
    const first = shamsi ? 6 : gregorianFirst;
    return Array.from({ length: 7 }, (_, i) => (first + i) % 7);
  };
  function taskDate(date: string, today: string) {
    if (!date) return "No date";
    return date === shift(today, -1)
      ? "Yesterday"
      : date === today
        ? "Today"
        : formatDay(date, {
            month: "short",
            day: "numeric",
            year:
              monthKey(date).slice(0, 4) !== monthKey(today).slice(0, 4)
                ? "numeric"
                : undefined,
          });
  }
  return {
    system,
    displayDate: formatDay,
    formatDay,
    longDate,
    taskDate,
    dayOfMonth,
    monthKey,
    monthDays,
    monthStart,
    monthEnd,
    shiftMonth,
    monthLabel,
    weekOffset,
    weekdayLabels,
    weekdayIndexes,
    weekdayOf,
  };
}
export type Calendar = ReturnType<typeof makeCalendar>;
export const gregorianCalendar = makeCalendar("gregorian");
export const shamsiCalendar = makeCalendar("shamsi");
export const calendarOf = (items: Item[]): CalendarSystem =>
  items.find((x) => x.kind === "settings")?.data.calendar === "shamsi"
    ? "shamsi"
    : "gregorian";

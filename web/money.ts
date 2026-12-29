const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const fraction = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const money = (cents: number) =>
  (Number.isInteger(cents / 100) ? whole : fraction).format(cents / 100);
const eastern = /[\u06f0-\u06f9\u0660-\u0669\u066b\u066c]/g;
const latin = (c: string) =>
  c === "\u066b" ? "." : c === "\u066c" ? "," : String(c.charCodeAt(0) & 15);
export const latinDigits = (text: string) => text.replace(eastern, latin);
export function parsePrice(text: string) {
  const v = latinDigits(text.trim());
  const match = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?([Kk])?$/.exec(v);
  if (!match) return;
  const cents =
    (Number(match[1].replaceAll(",", "")) * 100 +
      Number((match[2] || "").padEnd(2, "0"))) *
    (match[3] ? 1000 : 1);
  if (cents <= 90000000000) return cents;
}

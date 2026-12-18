import { readdirSync, readFileSync } from "node:fs";

const theme = readFileSync("web/style.css", "utf8");

function luminance(token) {
  const hex = theme.match(
    new RegExp("--" + token + ":\\s*#([a-f0-9]{6});", "i"),
  )?.[1];
  if (!hex) throw Error("Missing color token " + token);
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

let previous = -1;
for (const surface of ["bg", "panel", "elevated", "overlay"]) {
  const background = luminance(surface);
  if (background <= previous)
    throw Error(
      "Increase luminance for --" + surface + " to preserve surface elevation.",
    );
  for (const foreground of ["text", "muted", "mint"]) {
    const pair = [luminance(foreground), background];
    if ((Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05) < 4.5)
      throw Error(
        "Increase contrast between --" +
          foreground +
          " and --" +
          surface +
          " to at least 4.5:1.",
      );
  }
  previous = background;
}

for (const [foreground, background] of [
  ["mint", "selected"],
  ["on-accent", "mint"],
  ["warning", "elevated"],
  ["priority-high", "panel"],
  ["priority-medium", "panel"],
  ["priority-low", "panel"],
  ["ink-2", "bg"],
  ["ink-3", "bg"],
  ["danger", "bg"],
  ["warn", "bg"],
  ["slate", "bg"],
  ["focus", "bg"],
  ["toast-text", "toast"],
  ["toast-action", "toast"],
  ["toast-alert-ink", "toast-alert-bg"],
  ["ink-2", "selected"],
  ["ink-2", "paper-deep"],
  ["warn", "panel"],
]) {
  const pair = [luminance(foreground), luminance(background)];
  if ((Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05) < 4.5)
    throw Error(
      "Insufficient contrast for " + foreground + " on " + background,
    );
}

for (const file of readdirSync("web").filter((f) => f.endsWith(".css"))) {
  const css = readFileSync("web/" + file, "utf8");
  if (/(?:^|[;{\s])color:\s*var\(--activity\)/.test(css))
    throw Error(
      "web/" + file + " Use --warn for text; --activity is for fills only.",
    );
  for (const [block] of css.matchAll(/\{[^{}]*\}/g)) {
    if (
      /background:\s*var\(--(?:selected|paper-deep)\)/.test(block) &&
      /(?:^|[;{\s])color:\s*var\(--(?:muted|ink-3)\)/.test(block)
    )
      throw Error(
        "web/" +
          file +
          " Use --ink-2 for text on --selected or --paper-deep backgrounds.",
      );
  }
}

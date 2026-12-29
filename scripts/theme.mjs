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
  ["on-accent", "olive"],
  ["pick-text", "pick"],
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
  ["text", "nav-hover"],
  ["on-accent", "danger"],
  ["on-accent", "danger-hover"],
  ["on-accent", "accent-hover"],
]) {
  const pair = [luminance(foreground), luminance(background)];
  if ((Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05) < 4.5)
    throw Error(
      "Insufficient contrast for " + foreground + " on " + background,
    );
}

for (const [foreground, background] of [
  ["field-line", "bg"],
  ["field-line", "panel"],
  ["ink-3", "bg"],
  ["ink-3", "panel"],
  ["panel", "field-line"],
]) {
  const pair = [luminance(foreground), luminance(background)];
  if ((Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05) < 3)
    throw Error(
      "Control boundary --" +
        foreground +
        " needs 3:1 contrast on --" +
        background +
        ". --rule stays decorative; use --field-line for control edges.",
    );
}

for (const ring of ["ring-open", "ring-missed"]) {
  const pair = [luminance(ring), luminance("bg")];
  if ((Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05) < 3)
    throw Error("Habit ring --" + ring + " needs 3:1 contrast on --bg");
}

for (let i = 0; i < 9; i++) {
  const pair = [luminance("cat" + i), luminance("bg")];
  if ((Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05) < 3)
    throw Error("Chart fill --cat" + i + " needs 3:1 contrast on --bg");
}

for (const file of readdirSync("web").filter((f) => f.endsWith(".css"))) {
  const css = readFileSync("web/" + file, "utf8");
  if (/(?:^|[;{\s])color:\s*var\(--(?:rule|rule-soft|line)\)/.test(css))
    throw Error(
      "web/" +
        file +
        " --rule is too faint for text; use --ink-3 for quiet text.",
    );
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const control = /\b(?:input|textarea|select)\b|Trigger\b|\.switch\b/;
    if (!control.test(selector)) continue;
    const faint = /var\(--(?:rule|rule-soft|line)\)/;
    const edge = body.match(/(?:^|[;{\s])border(?:-[\w-]+)?:[^;]*/g) ?? [];
    const track = /\.switch\b/.test(selector)
      ? (body.match(/(?:^|[;{\s])background:[^;]*/g) ?? [])
      : [];
    if ([...edge, ...track].some((d) => faint.test(d)))
      throw Error(
        "web/" +
          file +
          " " +
          selector.trim().replace(/\s+/g, " ") +
          " uses --rule as a control boundary; use --field-line (3:1) instead.",
      );
  }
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

const rules = readdirSync("web")
  .filter((f) => f.endsWith(".css"))
  .flatMap((file) =>
    Array.from(
      readFileSync("web/" + file, "utf8").matchAll(/([^{}]+)\{([^{}]*)\}/g),
      ([, selectors, body]) =>
        selectors.split(",").map((s) => ({
          file,
          selector: s.trim().replace(/\s+/g, " "),
          body,
        })),
    ).flat(),
  );
const quiet = /(?:^|[;{\s])color:\s*var\(--(?:muted|ink-3)\)/;
const missing = [];
const shaded = rules
  .filter((r) => /background:\s*var\(--(?:selected|paper-deep)\)/.test(r.body))
  .map((r) => r.selector.split(" ").pop())
  .filter((s) => /^\.[\w-]+\[[^\]]+\]$/.test(s));
for (const state of new Set(shaded)) {
  const base = state.slice(0, state.indexOf("["));
  for (const r of rules) {
    const at = r.selector.indexOf(base + " ");
    if (at < 0 || !quiet.test(r.body)) continue;
    const tail = r.selector.slice(at + base.length);
    if (/svg$/.test(tail)) continue;
    if (
      !rules.some(
        (o) =>
          o.selector.endsWith(state + tail) &&
          /(?:^|[;{\s])color:/.test(o.body) &&
          !quiet.test(o.body),
      )
    )
      missing.push(
        "web/" +
          r.file +
          " " +
          r.selector +
          " needs an --ink-2 override under " +
          state +
          ".",
      );
  }
}
if (missing.length) throw Error(missing.join("\n"));

const currentNav = rules.find(
  (rule) => rule.selector === "#workspaceNav .navRow:has(> button.current)",
);
if (
  !currentNav ||
  !/(?:^|[;{\s])background:\s*var\(--nav-hover\)\s*;/.test(currentNav.body) ||
  /gradient\(|nav-mark|border-left/.test(currentNav.body)
)
  throw Error("Use the shared hover fill with no sidebar selection stripe.");

const token = (name) =>
  theme.match(new RegExp("--" + name + ":\\s*(#[a-f0-9]{6});", "i"))?.[1];
const hoverNav = rules.find(
  (rule) => rule.selector === "#workspaceNav .navRow:hover",
);
const hoverToken = hoverNav?.body.match(
  /(?:^|[;{\s])background:\s*var\(--([\w-]+)\)\s*;/,
)?.[1];
if (!hoverToken || token(hoverToken) === token("nav-hover"))
  throw Error(
    "Hover on a non-current sidebar row must not use the current page fill; set #workspaceNav .navRow:hover background to --nav-hover-soft.",
  );

const currentAt = theme.indexOf(
  "button:not(.navChevron, .smartMenuButton).current",
);
const dropAt = theme.indexOf('> button[data-destination="true"]');
if (
  currentAt < 0 ||
  dropAt < currentAt ||
  !theme.slice(dropAt - 80, dropAt).includes("#workspaceNav")
)
  throw Error(
    "web/style.css Keep the #workspaceNav data-destination drop highlight after the current-page rule so dragging onto the current page still shows the target.",
  );

const shared = /\.(primary|secondary|ghost|iconButton)\b/;
const paint =
  /(?:^|[;{\s])(?:background|color|border|box-shadow|outline|text-decoration|font-weight)(?:-[\w-]+)?:/;
const bareButton = /\bbutton(?::hover(?::not\(:disabled\))?)?$/;
const buttonAllow = [
  [".feedback", "toast actions sit on the toast surface"],
  [".calOverflow", "corner radius only, matched to its container"],
  [".moveFlyout", "corner radius only, menu rows"],
  [".expenseChips", "category filter chips toggle with aria-pressed"],
  [".limitsWords", "16px inline info dot inside a sentence"],
  [".limitsGroup", "compact choice chips inside a limits row"],
  [".pl-tabs", "segmented tabs with an underline indicator"],
  [".spTabs", "segmented tabs with an underline indicator"],
  [".tsTabs", "segmented tabs with an underline indicator"],
  [".secNav", "settings section tabs"],
  [".tsWeekdays", "weekday toggles"],
  [".hbWeek", "habit week cells"],
  [".hbGrid", "habit check grid cells"],
  [".hbPaneDays", "weekday toggles"],
  [".journalDays", "journal day strip"],
  [".moodPick", "mood choice toggles"],
  [".insBars", "chart bars as buttons"],
  [".pl-bars", "chart bars as buttons"],
  [".spBars", "chart bars as buttons"],
  [".orderQty", "quantity stepper"],
  [".stepRow", "inline checklist step tools"],
  [".taskMore", "disclosure heading in the task editor"],
  [".tsQuick", "quick date choices inside the date picker"],
  [".tsMonth", "date picker month navigation"],
  [".tsGrid", "date picker day cells"],
];
const toggle =
  /\[aria-(?:pressed|selected|checked|current)|:checked|\.is-today|\.on\b/;
const inkFill =
  /background:\s*var\(--(?:text|mint|danger|terra|olive|accent-hover)\)/;
const paperText = /(?:^|[;{\s])color:\s*var\(--(?:panel|on-accent|bg|sheet)\)/;
const rowHover = /^[^\s]*(?:Row|\.spCat)\b[^\s]*:hover/;
const buttons = [];
for (const file of readdirSync("web").filter((f) => f.endsWith(".css")))
  for (const [, selector] of readFileSync("web/" + file, "utf8").matchAll(
    /([^{};]+)\{/g,
  ))
    if (/,\s*(?:\)|,|$)|\(\s*,|^\s*,/.test(selector))
      buttons.push(
        "web/" +
          file +
          " " +
          selector.trim() +
          " has an empty selector in a list, so browsers drop the whole rule; remove the extra comma.",
      );
const chosen = /aria-(?:pressed|selected|checked)="true"|:checked/;
for (const r of rules) {
  if (
    chosen.test(r.selector) &&
    !r.selector.includes(".spBars") &&
    /background:\s*var\(--(?:text|mint)\)/.test(r.body)
  )
    buttons.push(
      "web/" +
        r.file +
        " " +
        r.selector +
        " fills a chosen control with black; use --pick with --pick-text for pills or --olive for solid marks.",
    );
  if (r.file === "style.css") continue;
  const where = "web/" + r.file + " " + r.selector;
  const kind = r.selector.match(shared)?.[1];
  if (
    !kind &&
    bareButton.test(r.selector) &&
    paint.test(r.body) &&
    !buttonAllow.some(([scope]) => r.selector.includes(scope))
  )
    buttons.push(
      where +
        " paints a bare button; give it .primary, .secondary, .ghost or .iconButton from web/style.css, or allow-list it in scripts/theme.mjs with a reason.",
    );
  if (kind && paint.test(r.body))
    buttons.push(
      where +
        " restyles ." +
        kind +
        "; keep button looks in web/style.css and only size or place it here.",
    );
  else if (
    !toggle.test(r.selector) &&
    inkFill.test(r.body) &&
    paperText.test(r.body)
  )
    buttons.push(
      where +
        ' paints its own primary button; use className="primary" (or "primary danger") from web/style.css.',
    );
  if (
    rowHover.test(r.selector.replace(/\(\s+/g, "(").split(" ").pop()) &&
    /(?:^|[;{\s])background(?:-color|-image)?:/.test(r.body)
  )
    buttons.push(
      where +
        " sets its own row hover; add the row to the shared row hover in web/style.css.",
    );
}
if (buttons.length) throw Error(buttons.join("\n"));

import "./theme.mjs";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import ts from "typescript";
const scripts = JSON.parse(readFileSync("package.json", "utf8"));
for (const command of [
  scripts.scripts.ci,
  scripts.scripts["check:build"],
  ...Object.values(scripts["simple-git-hooks"]),
])
  if (/npm run build\b|vite build(?!.*--outDir)/.test(command))
    throw Error(
      "package.json: ci and git hooks must use check:build, because npm run build replaces the web files a running Tempo serves.",
    );
const swift = readFileSync("mac/TempoApp.swift", "utf8");
const shell = readFileSync("web/main.tsx", "utf8");
const menuPages = [
  ...swift.matchAll(/item\("(\w+)", #selector\(goTo/g),
  ...swift.match(/let pages = \[([^\]]+)\]/)[1].matchAll(/["](\w+)["]/g),
].map(([, name]) => name);
for (const name of menuPages)
  if (
    !shell.includes(`aria-label="${name}"`) &&
    !new RegExp(`\\["${name}", [A-Z]\\w+\\]`).test(shell)
  )
    throw Error(
      `web/main.tsx: the Mac app's Go menu finds "${name}" by its aria-label; give that sidebar button aria-label="${name}".`,
    );
if (!/^out=\S+\.noindex\/Tempo\.app$/m.test(readFileSync("mac/build.sh", "utf8")))
  throw Error(
    "mac/build.sh: build Tempo.app inside a .noindex folder, because Spotlight lists every other copy as a second Tempo.",
  );
const openRows = readFileSync("BACKLOG.md", "utf8");
const doneRows = readFileSync("docs/backlog-done.md", "utf8");
const numbers = (text) => [...text.matchAll(/^- (T\d+) /gm)].map((m) => m[1]);
const rowNumbers = [...numbers(openRows), ...numbers(doneRows)];
const twice = rowNumbers.find((n, i) => rowNumbers.indexOf(n) !== i);
if (twice)
  throw Error(
    `${twice} is listed twice: a row lives in BACKLOG.md while open and moves to docs/backlog-done.md when done.`,
  );
const closed = openRows.match(/^- (T\d+) (DONE|DROPPED|RETIRED|SUPERSEDED)/m);
if (closed)
  throw Error(
    `BACKLOG.md: ${closed[1]} is ${closed[2]}; move it to the top of docs/backlog-done.md.`,
  );
const unfinished = doneRows.match(
  /^- (T\d+) (QUEUED|IN PROGRESS|WAITING|BLOCKED|REOPENED)/m,
);
if (unfinished)
  throw Error(
    `docs/backlog-done.md: ${unfinished[1]} is ${unfinished[2]}; move it back to BACKLOG.md.`,
  );
const indexed = [
  ...readFileSync("docs/decisions.md", "utf8").matchAll(
    /^\| \[D(\d+)\]\(decisions\/([\w-]+\.md)#d(\d+)\)/gm,
  ),
].map(([, , file, anchor]) => `${file} D${anchor}`);
const written = readdirSync("docs/decisions").flatMap((file) =>
  [
    ...readFileSync("docs/decisions/" + file, "utf8").matchAll(/^## D(\d+)$/gm),
  ].map((m) => `${file} D${m[1]}`),
);
const unmatched = [
  ...indexed.filter((d, i) => !written.includes(d) || indexed.indexOf(d) !== i),
  ...written.filter((d, i) => !indexed.includes(d) || written.indexOf(d) !== i),
];
if (unmatched.length)
  throw Error(
    `docs/decisions: ${unmatched.join(", ")} needs exactly one heading in its area file and one line in docs/decisions.md.`,
  );
const imports = new Map();
const files = ["web", "src", "tests", "scripts"]
  .filter(existsSync)
  .flatMap((dir) =>
    readdirSync(dir, { recursive: true }).map((f) => dir + "/" + f),
  )
  .filter(
    (f) =>
      !f.includes("/dist/") &&
      !f.includes("/node_modules/") &&
      /\.(rs|tsx?|mjs|css)$/.test(f),
  )
  .concat("vite.config.ts");
for (const f of files) {
  const source = readFileSync(f, "utf8");
  const clean = source.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\\n])*'/g, "");
  if (/\/\/|\/\*/.test(clean))
    throw Error(
      f + " Remove code comments and express intent with names or tests.",
    );
  if (
    f.startsWith("web/") &&
    !/\.test\.tsx?$|^web\/(?:clock|calendarExport)\.ts$/.test(f) &&
    /\bnew Date\(\)/.test(clean)
  )
    throw Error(
      f +
        " Read the current day and time from web/clock.ts, which follows the time zone chosen in Settings.",
    );
  if (f.startsWith("src/") && f !== "src/store.rs" && /Local::now/.test(clean))
    throw Error(
      f + " Use store::now, which follows the time zone chosen in Settings.",
    );
  if (f.endsWith(".css")) {
    for (const [, key, value] of source.matchAll(
      /(?:^|[;{])\s*(--surface-padding|(?:margin|padding)(?:-[\w-]+)?|(?:column-|row-)?gap)\s*:\s*([^;}]+)/gm,
    )) {
      if (/\d(?:px|rem|em)\b/.test(value))
        throw Error(f + " Use shared 4px spacing tokens for " + key + ".");
    }
    for (const [, name, value] of source.matchAll(
      /--space-(\d+):\s*(\d+)px/g,
    )) {
      if (name !== value || Number(value) % 4)
        throw Error(
          f + " Spacing tokens must match their name and use multiples of 4px.",
        );
    }
  }
  if (!/\.tsx?$/.test(f)) continue;
  const file = ts.createSourceFile(f, source, ts.ScriptTarget.Latest);
  function visit(n) {
    if (
      ts.isJsxAttribute(n) &&
      n.name.getText(file) === "type" &&
      n.initializer &&
      /["'](?:date|time|datetime-local)["']/.test(n.initializer.getText(file))
    )
      throw Error(f + " Use DateTimePicker for dates, times and reminders.");
    if (
      ts.isCallExpression(n) &&
      /^(?:(?:window|globalThis)\.)?(?:confirm|alert|prompt)$/.test(
        n.expression.getText(file),
      )
    )
      throw Error(
        f +
          " Use useConfirm or Alert from Feedback instead of browser prompts.",
      );
    if (n.kind === ts.SyntaxKind.AnyKeyword)
      throw Error(f + " Use a precise type instead of any.");
    if (
      (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) &&
      n.moduleSpecifier &&
      ts.isStringLiteral(n.moduleSpecifier) &&
      n.moduleSpecifier.text.startsWith("./") &&
      f.startsWith("web/") &&
      !ts.isImportTypeNode(n) &&
      !(ts.isImportDeclaration(n) && n.importClause?.isTypeOnly) &&
      !(ts.isExportDeclaration(n) && n.isTypeOnly) &&
      !(
        ts.isImportDeclaration(n) &&
        n.importClause &&
        !n.importClause.name &&
        n.importClause.namedBindings &&
        ts.isNamedImports(n.importClause.namedBindings) &&
        n.importClause.namedBindings.elements.every((e) => e.isTypeOnly)
      )
    ) {
      const target = ["", ".ts", ".tsx"]
        .map((ext) => "web/" + n.moduleSpecifier.text.slice(2) + ext)
        .find((p) => existsSync(p) && /\.tsx?$/.test(p));
      if (target) imports.set(f, [...(imports.get(f) ?? []), target]);
    }
    if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier)) {
      const path = n.moduleSpecifier.text;
      if (
        f.startsWith("web/") &&
        (path.startsWith("../") || path.startsWith("node:"))
      )
        throw Error(
          f +
            " Keep browser imports inside web and access the server through api.ts.",
        );
      if (f === "web/model.ts" && (path.startsWith(".") || path === "react"))
        throw Error(
          f + " Keep the shared model independent of views and network access.",
        );
    }
    ts.forEachChild(n, visit);
  }
  visit(file);
}
const done = new Set();
function walk(f, trail) {
  if (trail.includes(f))
    throw Error(
      [...trail.slice(trail.indexOf(f)), f].join(" -> ") +
        " Import cycle: move the shared code into its own module so the import graph stays one-way.",
    );
  if (done.has(f)) return;
  for (const next of imports.get(f) ?? []) walk(next, [...trail, f]);
  done.add(f);
}
for (const f of imports.keys()) walk(f, []);

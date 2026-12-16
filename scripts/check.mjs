import "./theme.mjs";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import ts from "typescript";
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

import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "../node_modules/typescript/lib/typescript.js";
function sources(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? sources(join(directory, entry.name))
      : /\.[jt]sx?$/.test(entry.name)
        ? [join(directory, entry.name)]
        : [],
  );
}
test("Standard admin UI contains no raw JSON viewer, diagnostic disclosure or rendered JSON.stringify", () => {
  for (const file of [
    ...sources(fileURLToPath(new URL("../components/", import.meta.url))),
    ...sources(fileURLToPath(new URL("../app/", import.meta.url))),
  ]) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(
      text,
      /<pre\b|Technical Details|technical-details|JsonViewer|ReactJson|safeTechnical/i,
      file,
    );
    const ast = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    function visit(node) {
      if (
        ts.isCallExpression(node) &&
        node.expression.getText(ast) === "JSON.stringify"
      ) {
        let ancestor = node.parent,
          rendered = false;
        while (ancestor) {
          if (ts.isFunctionLike(ancestor)) break;
          if (ts.isJsxExpression(ancestor)) {
            rendered = true;
            break;
          }
          ancestor = ancestor.parent;
        }
        assert.equal(
          rendered,
          false,
          `${file}: JSON serialization must not be rendered as UI`,
        );
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }
});

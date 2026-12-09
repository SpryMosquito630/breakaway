/** Read-only extraction candidates. Never rewrites domain values or arbitrary strings. */
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root = path.resolve(__dirname, "../..");
const areas = ["src/screens", "src/components", "src/data", "src/domain"];
const attributes = new Set([
  "label",
  "title",
  "body",
  "placeholder",
  "accessibilityLabel",
  "accessibilityHint",
  "hint",
  "subtitle",
]);
const records = [];
for (const area of areas) {
  for (const name of fs.readdirSync(path.join(root, area)).sort()) {
    if (!/\.tsx?$/.test(name) || / 2\./.test(name)) continue;
    const file = `${area}/${name}`;
    const source = ts.createSourceFile(
      file,
      fs.readFileSync(path.join(root, file), "utf8"),
      ts.ScriptTarget.Latest,
      true,
      name.endsWith("tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const candidates = [];
    const visit = (node) => {
      let kind;
      if (ts.isJsxText(node) && node.text.trim()) kind = "jsx-text";
      else if (
        ts.isStringLiteral(node) &&
        ts.isJsxAttribute(node.parent) &&
        attributes.has(node.parent.name.getText(source))
      )
        kind = "presentation-attribute";
      else if (
        (area === "src/data" || area === "src/domain") &&
        ts.isStringLiteral(node) &&
        /\s/.test(node.text) &&
        node.text.length > 15
      )
        kind = "authored-candidate-review-required";
      if (kind)
        candidates.push({
          line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
          kind,
          text: node.text.replace(/\s+/g, " ").trim(),
        });
      ts.forEachChild(node, visit);
    };
    visit(source);
    if (candidates.length) records.push({ file, count: candidates.length, candidates });
  }
}
const result = {
  schema: 1,
  note: "Candidate inventory only. Conditional strings, templates, variables, alerts, accessibility expressions and imported domain content require manual review. Counts are a lower bound, never a completion metric.",
  totalCandidates: records.reduce((sum, file) => sum + file.count, 0),
  files: records,
};
const output = process.argv[2];
if (output)
  fs.writeFileSync(path.resolve(root, output), JSON.stringify(result, null, 2) + "\n");
else process.stdout.write(JSON.stringify(result, null, 2) + "\n");

// Compile a contest JSON (or the built-in example) to PDF with the Node
// version of typst.ts. Usage:
//   node scripts/compile-example.ts [contest.json | example] [out.pdf] [--style classic] [--lang zh] [--only 3]
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { NodeCompiler } from "@myriaddreamin/typst-ts-node-compiler";
import { buildContest, imagePath } from "../src/build.ts";
import { exampleContest } from "../src/examples.ts";
import { normalizeContest, PRESETS } from "../src/types.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const style = flag("--style");
const lang = flag("--lang");
const only = flag("--only"); // e.g. --only 7  (preview a single problem, 0-based)
const [input, output = "out.pdf"] = args;

const doc = input && input !== "example" ? normalizeContest(JSON.parse(readFileSync(input, "utf8"))) : exampleContest();
if (style) {
  const preset = PRESETS[style as keyof typeof PRESETS];
  if (!preset) throw new Error("unknown style " + style);
  doc.settings.style = style as keyof typeof PRESETS;
  doc.settings.layout = structuredClone(preset.layout);
  doc.settings.fontSize = preset.fontSize;
}
if (lang) doc.settings.lang = lang as "en" | "zh";

const ws = mkdtempSync(join(tmpdir(), "icpc-"));
cpSync(join(root, "src/typst"), join(ws, "template"), { recursive: true });
const built = buildContest(doc, only !== undefined ? { only: [Number(only)], frontPages: false } : {});
for (const [p, src] of Object.entries(built.sources)) {
  mkdirSync(dirname(join(ws, p)), { recursive: true });
  writeFileSync(join(ws, p), src);
}
// Image paths in the generated sources are URI-encoded.
for (const name of built.images) {
  const img = doc.images.find((i) => i.name === name)!;
  const p = join(ws, imagePath(name));
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, Buffer.from(img.data, "base64"));
}

const compiler = NodeCompiler.create({
  workspace: ws,
  fontArgs: [{ fontPaths: [join(root, "public/fonts"), join(root, "public/fonts/cjk"), join(root, "public/fonts/gyre"), join(root, "public/fonts/ncm")] }],
});
const res = compiler.compile({ mainFilePath: join(ws, "template/main.typ") });
const diag = res.takeDiagnostics();
if (diag) console.log("diagnostics:", JSON.stringify(compiler.fetchDiagnostics(diag), null, 1));
if (!res.result) {
  console.error("compile failed");
  process.exit(1);
}
writeFileSync(output, compiler.pdf(res.result));
for (const w of built.warnings) console.log("warning:", w);
console.log(`ok: ${res.result.numOfPages} pages -> ${output} (workspace ${ws})`);

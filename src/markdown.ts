// Markdown (CommonMark + GFM + $math$) -> Typst markup.
//
// Every construct is emitted in "function call" form (`#strong[...]`,
// `#list(...)`) rather than Typst's own lightweight markup, so that user text
// can never accidentally form Typst syntax. Plain text is escaped.

import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkCjkFriendly from "remark-cjk-friendly";
import remarkDirective from "remark-directive";
import type { ContainerDirective, LeafDirective, TextDirective } from "mdast-util-directive";
import type { Root, RootContent, PhrasingContent, ListItem, Table, TableCell } from "mdast";

export interface ConvertOptions {
  /** Map an image URL from Markdown to a path in the Typst virtual file
   * system, or null if it is not available. */
  resolveImage: (url: string) => string | null;
}

export interface ConvertResult {
  typst: string;
  warnings: string[];
}

// remark-cjk-friendly: `*强调。*后文`、`这是*“引号”*` 等紧挨中文标点的强调也能识别。
// remark-directive: Luogu's `:::info[title]`, `:::align{center}`, `:::epigraph[…]`, `::cute-table`.
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkDirective)
  .use(remarkCjkFriendly);

/**
 * Luogu-style table directive: a line `::cute-table` / `::cute-table{tuack}`
 * right before a table. Its merge syntax (`^` / `<` cells) is supported for
 * every table, so the line itself is simply dropped (outside code fences).
 */
function stripTableDirectives(md: string): string {
  let fence: string | null = null;
  return md
    .split("\n")
    .map((line) => {
      const f = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
      if (f) {
        if (fence === null) fence = f[1][0];
        else if (f[1][0] === fence) fence = null;
        return line;
      }
      if (fence === null && /^\s*::cute-table(\{[^}]*\})?\s*$/.test(line)) return "";
      return line;
    })
    .join("\n");
}

/** Escape a JS string as a Typst string literal (including quotes). */
export function typstString(s: string): string {
  return (
    '"' +
    s.replace(/[\\"\n\r\t]/g, (c) =>
      c === "\\" ? "\\\\" : c === '"' ? '\\"' : c === "\n" ? "\\n" : c === "\r" ? "" : "\\t",
    ) +
    '"'
  );
}

/** Escape plain text for Typst markup mode. Newlines become spaces. */
export function escapeText(s: string): string {
  return s
    .replace(/\r?\n/g, " ")
    .replace(/[\\#*_`$<>@\[\]~=\-+/]/g, (c) => "\\" + c);
}

/**
 * MiTeX turns `|x|` into `| x |`, which Typst spaces like a relation. When a
 * formula contains an even number of bare `|`, treat them as absolute-value
 * pairs and use \lvert / \rvert instead. (`\|`, `\left|`, `\big|` … are kept.)
 */
export function fixAbsBars(tex: string): string {
  const bare: number[] = [];
  const re = /\\(?:left|right|middle|[bB]igg?[lrm]?)\s*\||\\\||\\[a-zA-Z]+|\|/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tex))) if (m[0] === "|") bare.push(m.index);
  if (bare.length === 0 || bare.length % 2 === 1) return tex;
  let out = "";
  let last = 0;
  bare.forEach((pos, k) => {
    out += tex.slice(last, pos) + (k % 2 === 0 ? "\\lvert " : "\\rvert ");
    last = pos + 1;
  });
  return out + tex.slice(last);
}

const SUB: Record<string, string> = {
  "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9",
  "₊": "+", "₋": "-", "₌": "=", "₍": "(", "₎": ")", "ₐ": "a", "ₑ": "e", "ₒ": "o", "ₓ": "x",
  "ₕ": "h", "ₖ": "k", "ₗ": "l", "ₘ": "m", "ₙ": "n", "ₚ": "p", "ₛ": "s", "ₜ": "t", "ᵢ": "i", "ⱼ": "j",
  "ᵣ": "r", "ᵤ": "u", "ᵥ": "v",
};
const SUP: Record<string, string> = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
  "⁺": "+", "⁻": "-", "⁼": "=", "⁽": "(", "⁾": ")", "ⁿ": "n", "ⁱ": "i",
};
const SUB_RE = new RegExp(`[${Object.keys(SUB).join("")}]+`, "gu");
const SUP_RE = new RegExp(`[${Object.keys(SUP).join("")}]+`, "gu");

/** `M₁₁` / `x²` inside a formula -> `M_{11}` / `x^{2}` (the math font has no such glyphs). */
export function unicodeScriptsToTex(tex: string): string {
  return tex
    .replace(SUB_RE, (r) => "_{" + [...r].map((c) => SUB[c]).join("") + "}")
    .replace(SUP_RE, (r) => "^{" + [...r].map((c) => SUP[c]).join("") + "}");
}

const CASES_ENVS = new Set(["cases", "rcases", "dcases", "drcases", "cases*", "dcases*"]);
const GRID_ENVS = new Set([...CASES_ENVS, "matrix", "pmatrix", "bmatrix", "Bmatrix", "vmatrix", "Vmatrix", "array"]);

/**
 * LaTeX `cases` puts a \quad between the value and the condition; Typst's
 * `cases` aligns at `&` with no gap, and MiTeX's `array` leaves only half of
 * LaTeX's 2\arraycolsep between columns. Inline, Typst also sets matrix/cases cells
 * in script size, while LaTeX keeps them at text size: wrap such environments
 * in `{\displaystyle ...}` (cells are one style smaller than their context).
 */
export function fixGrids(tex: string, inline: boolean): string {
  const re = /\\begin\s*\{([a-zA-Z*]+)\}|\\end\s*\{([a-zA-Z*]+)\}|\\[a-zA-Z]+|\\.|[{}&]/g;
  const stack: { env: string; depth: number; wrapped: boolean }[] = [];
  let depth = 0;
  let out = "";
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tex))) {
    const [tok, begin, end] = m;
    let rep: string | null = null;
    if (begin) {
      const env = CASES_ENVS.has(begin) ? begin.replace(/^d|\*$/g, "") : begin;
      const wrapped = inline && GRID_ENVS.has(begin) && !stack.some((f) => GRID_ENVS.has(f.env));
      stack.push({ env: begin, depth, wrapped });
      rep = (wrapped ? "{\\displaystyle " : "") + `\\begin{${env}}`;
    } else if (end) {
      const k = stack.map((f) => f.env).lastIndexOf(end);
      if (k >= 0) {
        const f = stack[k];
        stack.length = k;
        const env = CASES_ENVS.has(end) ? end.replace(/^d|\*$/g, "") : end;
        rep = `\\end{${env}}` + (f.wrapped ? "}" : "");
      }
    } else if (tok === "{") depth++;
    else if (tok === "}") depth--;
    else if (tok === "&") {
      const f = stack[stack.length - 1];
      if (f && f.depth === depth) {
        if (CASES_ENVS.has(f.env)) rep = "&\\quad ";
        else if (f.env === "array") rep = "&\\enspace ";
      }
    }
    if (rep !== null) {
      out += tex.slice(last, m.index) + rep;
      last = m.index + tok.length;
    }
  }
  return out + tex.slice(last);
}

/** Preprocess LaTeX before handing it to MiTeX. */
function tex(s: string, inline = false): string {
  return fixGrids(fixAbsBars(unicodeScriptsToTex(s)), inline);
}

interface Ctx {
  opts: ConvertOptions;
  warnings: string[];
  footnotes: Map<string, RootContent[]>;
  /** The Markdown source, to restore directives that are not meant as such. */
  source: string;
}

/** The original Markdown text of a node. */
function sourceOf(node: { position?: { start: { offset?: number }; end: { offset?: number } } }, ctx: Ctx): string {
  const a = node.position?.start.offset;
  const b = node.position?.end.offset;
  return a !== undefined && b !== undefined ? ctx.source.slice(a, b) : "";
}

const CALLOUTS = new Set(["info", "success", "warning", "error"]);

/** Luogu container directives. Unknown ones just render their content. */
function containerDirective(node: ContainerDirective, ctx: Ctx): string {
  const [first, ...others] = node.children;
  const hasLabel = first?.type === "paragraph" && (first.data as { directiveLabel?: boolean } | undefined)?.directiveLabel;
  const label = hasLabel ? inlines(first.children, ctx) : null;
  const body = blocks(hasLabel ? others : node.children, ctx);
  const attrs = node.attributes ?? {};
  const name = node.name.toLowerCase();
  if (CALLOUTS.has(name))
    return `#md-callout(${typstString(name)}, title: ${label !== null ? `[${label}]` : "none"})[${body}]`;
  if (name === "align") {
    const where = ["center", "right", "left"].find((k) => k in attrs) ?? "center";
    return `#md-align(${where})[${body}]`;
  }
  if (name === "epigraph") return `#md-epigraph(attribution: ${label !== null ? `[${label}]` : "none"})[${body}]`;
  ctx.warnings.push(`不认识的指令 :::${node.name}，按普通内容显示`);
  return label !== null ? `#strong[${label}];\n\n${body}` : body;
}

function leafDirective(node: LeafDirective, ctx: Ctx): string {
  if (node.name === "cute-table") return ""; // the table itself follows
  if (node.name === "bilibili" && node.children.length)
    return video(node.children.map((c) => ("value" in c ? c.value : "")).join(""));
  return escapeText(sourceOf(node, ctx));
}

/** Luogu has no inline directives, so `12:30` or `a:b` must stay plain text. */
function textDirective(node: TextDirective, ctx: Ctx): string {
  return escapeText(sourceOf(node, ctx));
}

/** Bilibili videos (Luogu: `![](bilibili:BV…)`) cannot play on paper: show a link. */
function video(id: string): string {
  const v = id.trim().replace(/^bilibili:/i, "");
  const url = /^av\d+$/i.test(v)
    ? `https://www.bilibili.com/video/${v}`
    : /^https?:/i.test(v)
      ? v
      : `https://www.bilibili.com/video/${v}`;
  return `#md-video(${typstString(url)}, ${typstString(v)})`;
}

function inlines(nodes: PhrasingContent[], ctx: Ctx): string {
  return nodes.map((n) => inline(n, ctx)).join("");
}

function inline(node: PhrasingContent, ctx: Ctx): string {
  switch (node.type) {
    case "text":
      return escapeText(node.value);
    case "emphasis":
      return `#emph[${inlines(node.children, ctx)}];`;
    case "strong":
      return `#strong[${inlines(node.children, ctx)}];`;
    case "delete":
      return `#strike[${inlines(node.children, ctx)}];`;
    case "inlineCode":
      return `#md-code(${typstString(node.value)});`;
    case "inlineMath":
      // `$$...$$` on one line is display math (as on Luogu / with KaTeX), not
      // inline math as remark-math has it.
      if (sourceOf(node, ctx).startsWith("$$")) return `#mitex(${typstString(tex(node.value))});`;
      return `#mi(${typstString(tex(node.value, true))});`;
    case "break":
      return "#linebreak();";
    case "link":
      return `#link(${typstString(node.url)})[${inlines(node.children, ctx)}];`;
    case "image":
      return image(node.url, node.title ?? "", node.alt ?? "", ctx, true);
    case "footnoteReference": {
      const def = ctx.footnotes.get(node.identifier);
      if (!def) return escapeText(`[^${node.label ?? node.identifier}]`);
      return `#footnote[${blocks(def, ctx)}];`;
    }
    case "html":
      return htmlInline(node.value);
    case "textDirective":
      return textDirective(node, ctx);
    default: {
      const n = node as { type: string; value?: string };
      ctx.warnings.push(`不支持的 Markdown 元素：${n.type}`);
      return n.value ? escapeText(n.value) : "";
    }
  }
}

function htmlInline(html: string): string {
  if (/^<br\s*\/?>$/i.test(html.trim())) return "#linebreak();";
  if (/^<!--[\s\S]*-->$/.test(html.trim())) return "";
  return escapeText(html);
}

/** Image attributes come from the Markdown title: `![](a.png "width=40% center")`. */
function parseImageAttrs(title: string) {
  let width: string | null = null;
  let height: string | null = null;
  let align = "center";
  for (const tok of title.split(/[\s,;]+/).filter(Boolean)) {
    const m = /^(width|height|w|h)\s*[=:]\s*(.+)$/i.exec(tok);
    const len = (v: string) => (/^\d+(\.\d+)?(%|pt|mm|cm|in|em)$/.test(v) ? v : null);
    if (m) {
      const v = len(m[2]);
      if (m[1][0].toLowerCase() === "w") width = v;
      else height = v;
    } else if (/^(left|right|center)$/i.test(tok)) align = tok.toLowerCase();
    else if (len(tok)) width = len(tok);
  }
  return { width, height, align };
}

function image(url: string, title: string, alt: string, ctx: Ctx, isInline: boolean): string {
  if (/^bilibili:/i.test(url.trim())) return isInline ? video(url) + ";" : video(url);
  const path = ctx.opts.resolveImage(url);
  if (!path) {
    ctx.warnings.push(`找不到图片：${url}（请先在“图片”页上传同名文件）`);
    return `#md-missing-image(${typstString(url)});`;
  }
  const { width, height, align } = parseImageAttrs(title);
  const args = [typstString(path)];
  if (width) args.push(`width: ${width}`);
  if (height) args.push(`height: ${height}`);
  if (alt) args.push(`alt: ${typstString(alt)}`);
  if (isInline) return `#md-image-inline(${args.join(", ")});`;
  return `#md-image(${args.join(", ")}, align: ${align})`;
}

function listItem(item: ListItem, ctx: Ctx): string {
  let body = blocks(item.children, ctx, item.spread === false);
  if (item.checked === true) body = "☑ " + body;
  else if (item.checked === false) body = "☐ " + body;
  return `[${body}]`;
}

interface GridCell {
  node: TableCell | null;
  mark: "" | "^" | "<";
  removed: boolean;
  rowspan: number;
  colspan: number;
}

function cellMark(c: TableCell | null): GridCell["mark"] {
  if (!c || c.children.length !== 1 || c.children[0].type !== "text") return "";
  const t = c.children[0].value.trim();
  return t === "^" || t === "<" ? t : "";
}

/**
 * GFM table with cell merging (Luogu cute-table / cnoi syntax):
 * a cell containing only `<` merges into the cell on its left,
 * a cell containing only `^` merges into the cell above.
 */
function table(node: Table, ctx: Ctx): string {
  const cols = Math.max(...node.children.map((r) => r.children.length));
  const grid: GridCell[][] = node.children.map((r) =>
    Array.from({ length: cols }, (_, c) => {
      const cell = r.children[c] ?? null;
      return { node: cell, mark: cellMark(cell), removed: false, rowspan: 1, colspan: 1 };
    }),
  );
  // `<`: right to left, so chains accumulate into the leftmost cell.
  for (const row of grid)
    for (let c = cols - 1; c > 0; c--)
      if (row[c].mark === "<" && !row[c - 1].removed) {
        row[c].removed = true;
        row[c - 1].colspan += row[c].colspan;
      }
  // `^`: bottom to top. Never merge into the header row (Typst cannot span
  // a header cell into the body).
  for (let r = grid.length - 1; r >= 2; r--)
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      const up = grid[r - 1][c];
      if (cell.mark === "^" && !cell.removed && !up.removed && up.colspan === cell.colspan) {
        cell.removed = true;
        up.rowspan += cell.rowspan;
      }
    }
  const render = (g: GridCell) => {
    const body = g.node ? inlines(g.node.children, ctx) : "";
    if (g.rowspan === 1 && g.colspan === 1) return `[${body}]`;
    const args = [];
    if (g.rowspan > 1) args.push(`rowspan: ${g.rowspan}`);
    if (g.colspan > 1) args.push(`colspan: ${g.colspan}`);
    return `table.cell(${args.join(", ")})[${body}]`;
  };
  const rowCells = (row: GridCell[]) => row.filter((g) => !g.removed).map(render);

  const align = (node.align ?? []).concat(Array(cols).fill(null)).slice(0, cols);
  // Vertically centre cells so merged (rowspan) cells look like LaTeX \multirow.
  const alignStr = align.map((a) => (a ?? "left") + " + horizon").join(", ");
  const [head, ...rest] = grid;
  const cells: string[] = [];
  if (head) cells.push(`table.header(${rowCells(head).join(", ")})`);
  for (const r of rest) {
    const rc = rowCells(r);
    if (rc.length) cells.push(rc.join(", "));
  }
  return `#md-table(columns: ${cols}, align: (${alignStr},), ${cells.join(", ")})`;
}

function blocks(nodes: RootContent[], ctx: Ctx, tight = false): string {
  const out = nodes.map((n) => block(n, ctx)).filter((s) => s !== "");
  return out.join(tight ? "\n" : "\n\n");
}

function block(node: RootContent, ctx: Ctx): string {
  switch (node.type) {
    case "paragraph": {
      // A paragraph that only contains one image is rendered as a block figure.
      const kids = node.children.filter((c) => !(c.type === "text" && c.value.trim() === ""));
      if (kids.length === 1 && kids[0].type === "image")
        return image(kids[0].url, kids[0].title ?? "", kids[0].alt ?? "", ctx, false);
      return inlines(node.children, ctx);
    }
    case "heading":
      return `#md-heading(${node.depth})[${inlines(node.children, ctx)}]`;
    case "thematicBreak":
      return "#md-rule()";
    case "blockquote":
      return `#md-quote[${blocks(node.children, ctx)}]`;
    case "list": {
      const items = node.children.map((i) => listItem(i, ctx)).join(", ");
      const tight = node.spread ? "false" : "true";
      if (node.ordered) return `#enum(start: ${node.start ?? 1}, tight: ${tight}, ${items})`;
      return `#list(tight: ${tight}, ${items})`;
    }
    case "code": {
      const lang = (node.lang ?? "").trim();
      if (lang === "typst-render" || lang === "typ-render") return node.value;
      if (lang === "math" || lang === "latex-math") return `#mitex(${typstString(tex(node.value))})`;
      // Luogu code block options: ```cpp line-numbers lines=5-6
      const meta = node.meta ?? "";
      const args = [typstString(node.value), `lang: ${lang ? typstString(lang) : "none"}`];
      if (/(^|\s)line-numbers(\s|$)/.test(meta)) args.push("numbers: true");
      const lines = /(?:^|\s)lines=([\d,\-\s]+)/.exec(meta);
      if (lines) {
        const hl: number[] = [];
        for (const part of lines[1].split(",")) {
          const [a, b] = part.split("-").map((x) => parseInt(x, 10));
          if (!Number.isFinite(a)) continue;
          for (let i = a; i <= (Number.isFinite(b) ? b : a) && i < a + 1000; i++) hl.push(i);
        }
        if (hl.length) args.push(`highlight: (${hl.join(", ")},)`);
      }
      return `#md-codeblock(${args.join(", ")})`;
    }
    case "math":
      return `#mitex(${typstString(tex(node.value))})`;
    case "table":
      return table(node, ctx);
    case "html": {
      const t = node.value.trim();
      if (/^<!--[\s\S]*-->$/.test(t)) return "";
      if (/^<br\s*\/?>$/i.test(t)) return "#v(0.5em)";
      if (/^<div\s+style\s*=\s*["']?page-break/i.test(t) || /^<pagebreak\s*\/?>$/i.test(t))
        return "#pagebreak(weak: true)";
      ctx.warnings.push("HTML 块会按纯文本显示");
      return escapeText(node.value);
    }
    case "containerDirective":
      return containerDirective(node, ctx);
    case "leafDirective":
      return leafDirective(node, ctx);
    case "footnoteDefinition":
      return ""; // rendered at the reference
    case "definition":
      return "";
    default: {
      const n = node as { type: string };
      if ("children" in n) return inlines((n as { children: PhrasingContent[] }).children, ctx);
      ctx.warnings.push(`不支持的 Markdown 元素：${n.type}`);
      return "";
    }
  }
}

export function markdownToTypst(md: string, opts: ConvertOptions): ConvertResult {
  const source = stripTableDirectives(md);
  const tree = processor.runSync(processor.parse(source)) as Root;
  const ctx: Ctx = { opts, warnings: [], footnotes: new Map(), source };
  for (const n of tree.children)
    if (n.type === "footnoteDefinition") ctx.footnotes.set(n.identifier, n.children);
  return { typst: blocks(tree.children, ctx), warnings: ctx.warnings };
}

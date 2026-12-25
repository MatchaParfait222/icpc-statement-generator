// Markdown (CommonMark + GFM + $math$) -> Typst markup.
//
// Every construct is emitted in "function call" form (`#strong[...]`,
// `#list(...)`) rather than Typst's own lightweight markup, so that user text
// can never accidentally form Typst syntax. Plain text is escaped.

import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { Root, RootContent, PhrasingContent, TableRow, ListItem } from "mdast";

export interface ConvertOptions {
  /** Map an image URL from Markdown to a path in the Typst virtual file
   * system, or null if it is not available. */
  resolveImage: (url: string) => string | null;
}

export interface ConvertResult {
  typst: string;
  warnings: string[];
}

const processor = unified().use(remarkParse).use(remarkGfm).use(remarkMath);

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

/** Preprocess LaTeX before handing it to MiTeX. */
function tex(s: string): string {
  return fixAbsBars(unicodeScriptsToTex(s));
}

interface Ctx {
  opts: ConvertOptions;
  warnings: string[];
  footnotes: Map<string, RootContent[]>;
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
      return `#mi(${typstString(tex(node.value))});`;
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

function tableRow(row: TableRow, ctx: Ctx): string[] {
  return row.children.map((c) => `[${inlines(c.children, ctx)}]`);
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
      return `#md-codeblock(${typstString(node.value)}, lang: ${lang ? typstString(lang) : "none"})`;
    }
    case "math":
      return `#mitex(${typstString(tex(node.value))})`;
    case "table": {
      const cols = Math.max(...node.children.map((r) => r.children.length));
      const align = (node.align ?? []).concat(Array(cols).fill(null)).slice(0, cols);
      const alignStr = align.map((a) => (a ? (a === "center" ? "center" : a) : "auto")).join(", ");
      const [head, ...rest] = node.children;
      const cells: string[] = [];
      if (head) cells.push(`table.header(${tableRow(head, ctx).join(", ")})`);
      for (const r of rest) {
        const row = tableRow(r, ctx);
        while (row.length < cols) row.push("[]");
        cells.push(row.join(", "));
      }
      return `#md-table(columns: ${cols}, align: (${alignStr},), ${cells.join(", ")})`;
    }
    case "html": {
      const t = node.value.trim();
      if (/^<!--[\s\S]*-->$/.test(t)) return "";
      if (/^<br\s*\/?>$/i.test(t)) return "#v(0.5em)";
      if (/^<div\s+style\s*=\s*["']?page-break/i.test(t) || /^<pagebreak\s*\/?>$/i.test(t))
        return "#pagebreak(weak: true)";
      ctx.warnings.push("HTML 块会按纯文本显示");
      return escapeText(node.value);
    }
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
  const tree = processor.runSync(processor.parse(md)) as Root;
  const ctx: Ctx = { opts, warnings: [], footnotes: new Map() };
  for (const n of tree.children)
    if (n.type === "footnoteDefinition") ctx.footnotes.set(n.identifier, n.children);
  return { typst: blocks(tree.children, ctx), warnings: ctx.warnings };
}

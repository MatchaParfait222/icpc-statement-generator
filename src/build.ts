// Turns a ContestDoc into the set of files the Typst template reads:
//   /contest.json            settings + problem metadata + sample texts
//   /p/<i>/<field>.typ       Markdown fields converted to Typst
//   /front.typ               optional front matter page
//   /img/<name>              uploaded images (binary, handled by the caller)
// Shared by the browser worker and the Node test script.

import { markdownToTypst } from "./markdown.ts";
import type { ContestDoc, Lang, Problem } from "./types.ts";
import { problemLetter } from "./types.ts";

export interface BuildOutput {
  /** Text sources, path -> Typst / JSON source */
  sources: Record<string, string>;
  /** Image names that are referenced and must be mapped to /img/<name>. */
  images: string[];
  warnings: string[];
  needsCJK: boolean;
  /** Font groups the worker must load: "lm" (always), "times", "cjk". */
  fontGroups: string[];
}

const HEADER = '#import "/template/md.typ": *\n';

const BB_LETTERLIKE: Record<string, number> = { C: 0x2102, H: 0x210d, N: 0x2115, P: 0x2119, Q: 0x211a, R: 0x211d, Z: 0x2124 };
const bbChar = (ch: string): string => {
  const c = ch.charCodeAt(0);
  if (BB_LETTERLIKE[ch]) return String.fromCodePoint(BB_LETTERLIKE[ch]);
  if (c >= 65 && c <= 90) return String.fromCodePoint(0x1d538 + c - 65);
  if (c >= 97 && c <= 122) return String.fromCodePoint(0x1d552 + c - 97);
  if (c >= 48 && c <= 57) return String.fromCodePoint(0x1d7d8 + c - 48);
  return ch;
};

/** Plain-text fields (problem letter, title): `\mathbb{R}`, `\Bbb Z`, `$\mathbb{N}$` -> ℝ ℤ ℕ. */
export function blackboardToUnicode(t: string): string {
  return t.replace(
    /(\$?)\\(?:mathbb|Bbb)\s*(?:\{([A-Za-z0-9 ]*)\}|([A-Za-z0-9]))(\$?)/g,
    (_, a: string, braced: string | undefined, single: string | undefined, b: string) => {
      const conv = [...(braced ?? single ?? "")].filter((ch) => ch !== " ").map(bbChar).join("");
      return (a && b ? "" : a) + conv + (a && b ? "" : b);
    },
  );
}

const CJK_RE = /[\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/;

export function imagePath(name: string): string {
  return "/img/" + encodeURIComponent(name);
}

function isNumber(s: string): boolean {
  return /^\s*\d+(\.\d+)?\s*$/.test(s);
}

/** "1" -> "1 second" / "1s" (short) / "1 秒", anything else is kept verbatim. */
export function formatTime(v: string, short: boolean, lang: Lang): string {
  const t = v.trim();
  if (!isNumber(t)) return t;
  const n = Number(t);
  if (lang === "zh") return `${n} 秒`;
  if (short) return `${n}s`;
  return `${n} second${n === 1 ? "" : "s"}`;
}

/** "256" -> "256 megabytes" / "256 MB" (short) / "256 MiB". */
export function formatMemory(v: string, short: boolean, lang: Lang): string {
  const t = v.trim();
  if (!isNumber(t)) return t;
  const n = Number(t);
  if (lang === "zh") return `${n} MiB`;
  if (short) return `${n} MB`;
  return `${n} megabyte${n === 1 ? "" : "s"}`;
}

/** Parse "< line" / "> line" interaction transcript into rows. */
export function parseInteraction(text: string): { dir: "read" | "write"; text: string }[] {
  const rows: { dir: "read" | "write"; text: string }[] = [];
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    if (raw.trim() === "") continue;
    const m = /^\s*([<>])\s?(.*)$/.exec(raw);
    const dir = m && m[1] === ">" ? "write" : "read";
    const line = m ? m[2] : raw;
    const last = rows[rows.length - 1];
    if (last && last.dir === dir) last.text += "\n" + line;
    else rows.push({ dir, text: line });
  }
  return rows;
}

/** Restrict what is typeset, for a fast preview of large problem sets. */
export interface BuildScope {
  /** Indices of the problems whose statements are typeset (others keep only
   * their letter and title, e.g. for the cover list). Undefined = all. */
  only?: number[];
  /** Typeset cover and front matter (if enabled in the settings). */
  frontPages?: boolean;
}

export function buildContest(doc: ContestDoc, scope: BuildScope = {}): BuildOutput {
  const { settings: s } = doc;
  const warnings: string[] = [];
  const sources: Record<string, string> = {};
  const usedImages = new Set<string>();
  const imageNames = new Set(doc.images.map((i) => i.name));

  const resolveImage = (url: string): string | null => {
    let name = url.trim();
    try {
      name = decodeURIComponent(name);
    } catch {
      /* keep */
    }
    name = name.replace(/^\.?\//, "");
    if (!imageNames.has(name)) return null;
    usedImages.add(name);
    return imagePath(name);
  };

  const md = (path: string, text: string, where: string): string | null => {
    if (!text.trim()) return null;
    const r = markdownToTypst(text, { resolveImage });
    for (const w of r.warnings) warnings.push(`${where}：${w}`);
    sources[path] = HEADER + r.typst + "\n";
    return path;
  };

  const shortLimits = s.layout.titleLayout === "inline";
  const text = (t: string) => blackboardToUnicode(t);
  const problems = doc.problems.map((p: Problem, i: number) => {
    const letter = text(p.letter.trim()) || problemLetter(i);
    if (scope.only && !scope.only.includes(i)) return { letter, title: text(p.title), skip: true };
    const where = `题目 ${letter}`;
    const dir = `/p/${i}`;
    return {
      letter,
      title: text(p.title),
      timeLimit: formatTime(p.timeLimit, shortLimits, s.lang),
      memoryLimit: formatMemory(p.memoryLimit, s.layout.titleLayout !== "olymp", s.lang),
      inputFile: p.inputFile.trim(),
      outputFile: p.outputFile.trim(),
      interactive: p.interactive,
      legend: md(`${dir}/legend.typ`, p.legend, where + " 题目描述"),
      input: md(`${dir}/input.typ`, p.input, where + " 输入"),
      output: md(`${dir}/output.typ`, p.output, where + " 输出"),
      interaction: p.interactive ? md(`${dir}/interaction.typ`, p.interaction, where + " 交互") : null,
      notes: md(`${dir}/notes.typ`, p.notes, where + " 提示"),
      samples: p.samples.map((sm, j) => ({
        input: sm.input.replace(/\r/g, "").replace(/\n+$/, ""),
        output: sm.output.replace(/\r/g, "").replace(/\n+$/, ""),
        interaction: p.interactive ? parseInteraction(sm.interaction) : [],
        explanation: md(`${dir}/sample-${j}.typ`, sm.explanation, `${where} 样例 ${j + 1} 解释`),
      })),
    };
  });

  const coverImages = s.coverImages
    .filter((n) => n && imageNames.has(n))
    .map((n) => (usedImages.add(n), imagePath(n)));
  let headerImage: string | null = null;
  if (s.headerImage && imageNames.has(s.headerImage)) {
    usedImages.add(s.headerImage);
    headerImage = imagePath(s.headerImage);
  }

  const frontPages = scope.frontPages ?? true;
  const front = frontPages ? md("/front.typ", s.frontMatter, "封面后页面") : null;

  const contest = {
    style: s.style,
    layout: s.layout,
    lang: s.lang,
    paper: s.paper,
    title: s.title,
    subtitle: s.subtitle,
    date: s.date,
    location: s.location,
    headerText: s.headerText.trim() || s.title,
    headerImage,
    coverImages,
    coverImageHeight: Math.max(0.5, Math.min(15, Number(s.coverImageHeight) || 3)),
    cover: s.cover && frontPages,
    coverProblemList: s.coverProblemList,
    front,
    frontTitle: s.frontMatterTitle,
    oddPageStart: s.oddPageStart,
    showMemoryLimit: s.showMemoryLimit,
    showIOFiles: s.showIOFiles,
    fontSize: Math.max(8, Math.min(14, Number(s.fontSize) || 10)),
    problems,
  };
  sources["/contest.json"] = JSON.stringify(contest);

  const needsCJK =
    s.lang === "zh" ||
    Object.values(sources).some((x) => CJK_RE.test(x));

  const fontGroups = ["lm", ...(s.layout.fontSet === "times" ? ["times"] : []), ...(needsCJK ? ["cjk"] : [])];
  return { sources, images: [...usedImages], warnings, needsCJK, fontGroups };
}

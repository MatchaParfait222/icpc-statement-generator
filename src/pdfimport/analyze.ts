// Guesses an ICPC problem-set layout (LayoutSpec and a few settings) from the
// geometry of an existing PDF. Pure functions: no pdf.js or DOM in here, so it
// can be tested in Node.
import type { Box, PageGeometry, TextRun } from "./read.ts";
import { PRESETS, type ContestSettings, type LabelKey, type LayoutSpec } from "../types.ts";

const CM = 72 / 2.54;
const round = (v: number, step: number) => Number((Math.round(v / step) * step).toFixed(4));
const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

// ------------------------------------------------------------ font classes ---

const has = (re: RegExp) => (f: string) => re.test(f);
// cm-super names: SFRM (roman), SFBX (bold), SFSS (sans), SFSX (sans bold), SFTT (mono).
export const isBold = has(/bold|medi(um)?\b|-medi|semibold|demi|black|heavy|cmbx|cmssbx|sfbx|sfsx|bx\d|-b$|\bb\b|_b\b|-sb/i);
export const isItalic = has(/ital|oblique|-it$|-it\b|cmti|cmsl|slant|kai|楷/i);
export const isMono = has(/mono|courier|cursor|cmtt|sftt|consol|typewriter|lmmono|nimbusmon|menlo|sfmono|fira ?code|inconsolata/i);
export const isSans = has(
  /sans|helvet|arial|heros|nimbussan|gothic|hei\b|heiti|黑|cmss|lmss|sfss|sfsx|verdana|calibri|segoe|tahoma|pingfang|yahei|lato|roboto|open ?sans|sourcehansans|noto ?sans|lmsans|ss1\d/i,
);
const isTimesLike = has(/times|nimbusrom|termes|tinos|liberationserif|ptm|stix|newtx|txfont|utm/i);

// -------------------------------------------------------------------- rows ---

export interface Seg {
  text: string;
  x0: number;
  x1: number;
  size: number;
  font: string;
}
export interface Row {
  page: number;
  y: number; // baseline from the top
  size: number; // largest font size in the row
  x0: number;
  x1: number;
  text: string;
  /** Pieces separated by large horizontal gaps (e.g. "Footer text ... 7"). */
  segs: Seg[];
  runs: TextRun[];
}

/** Groups text runs into rows (same baseline) and segments (no big gap). */
export function rowsOf(p: PageGeometry): Row[] {
  const runs = [...p.runs].sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: TextRun[][] = [];
  for (const r of runs) {
    // Sub/superscripts sit a little off the baseline: tolerance scales with size.
    const row = rows.find((g) => Math.abs(g[0].y - r.y) < Math.max(1.6, 0.3 * Math.min(g[0].size, r.size)));
    if (row) row.push(r);
    else rows.push([r]);
  }
  return rows
    .map((g) => {
      g.sort((a, b) => a.x - b.x);
      const segs: Seg[] = [];
      for (const r of g) {
        const last = segs[segs.length - 1];
        const gap = last ? r.x - last.x1 : Infinity;
        if (last && gap < 2.2 * Math.max(r.size, last.size)) {
          last.text += (gap > 0.15 * r.size ? " " : "") + r.text;
          last.x1 = Math.max(last.x1, r.x + r.width);
          last.size = Math.max(last.size, r.size);
        } else segs.push({ text: r.text, x0: r.x, x1: r.x + r.width, size: r.size, font: r.font });
      }
      for (const s of segs) s.text = s.text.replace(/\s+/g, " ").trim();
      const main = g.reduce((a, b) => (b.text.length > a.text.length ? b : a));
      return {
        page: p.index,
        y: main.y,
        size: Math.max(...g.map((r) => r.size)),
        x0: segs[0].x0,
        x1: Math.max(...segs.map((s) => s.x1)),
        text: segs.map((s) => s.text).join("  "),
        segs,
        runs: g,
      };
    })
    .sort((a, b) => a.y - b.y);
}

// ------------------------------------------------------------------ result ---

export interface Detected {
  layout: LayoutSpec;
  settings: Partial<ContestSettings>;
  problems: { letter: string; title: string; page: number }[];
  /** Region of a header made of graphics (a logo), to crop as an image. */
  headerCrop: { page: number; x0: number; y0: number; x1: number; y1: number } | null;
  /** Human-readable findings, in Chinese, for the import dialog. */
  report: string[];
  /** How sure we are that this is an ICPC-like problem set at all. */
  confidence: "high" | "low";
}

const DEFAULT_LABELS: Record<"en" | "zh", Partial<Record<LabelKey, string>>> = {
  en: {
    problem: "Problem",
    input: "Input",
    output: "Output",
    interaction: "Interaction",
    note: "Note",
    example: "Example",
    examples: "Examples",
    sampleInput: "Sample Input",
    sampleOutput: "Sample Output",
    sampleInteraction: "Sample Interaction",
    timeLimit: "Time limit",
    memoryLimit: "Memory limit",
    inputFile: "Input file",
    outputFile: "Output file",
  },
  zh: {
    problem: "题目",
    input: "输入格式",
    output: "输出格式",
    interaction: "交互格式",
    note: "提示",
    example: "样例",
    examples: "样例",
    sampleInput: "样例输入",
    sampleOutput: "样例输出",
    sampleInteraction: "样例交互",
    timeLimit: "时间限制",
    memoryLimit: "空间限制",
    inputFile: "输入文件",
    outputFile: "输出文件",
  },
};

// Section headings we recognise, by label key.
const SECTION_PATTERNS: [LabelKey, RegExp][] = [
  ["input", /^(input( format| specification| description)?|输入格式|输入描述|输入)$/i],
  ["output", /^(output( format| specification| description)?|输出格式|输出描述|输出)$/i],
  ["interaction", /^(interaction( protocol)?|交互格式|交互方式|交互)$/i],
  ["note", /^(notes?|explanations?|hints?|remarks?|提示|说明|注释|样例解释)$/i],
  ["examples", /^(examples?|samples?|样例|输入输出样例)$/i],
];

const PROBLEM_WORD = /^(Problem|Задача|题目|问题|試題|试题)$/i;
const LETTER = "[A-Z][A-Z0-9₀-₉]{0,3}";

/** Analyse a PDF. `pages` should be all (or the first few dozen) pages. */
export function analyze(pages: PageGeometry[]): Detected {
  const report: string[] = [];
  const rowsByPage = pages.map(rowsOf);
  const allRows = rowsByPage.flat();
  const allRuns = pages.flatMap((p) => p.runs);
  const W = pages[0]?.width ?? 595;
  const H = pages[0]?.height ?? 842;

  // ---- language, body font and size -------------------------------------
  const text = allRuns.map((r) => r.text).join("");
  const cjkChars = (text.match(/[\u3400-\u9fff]/g) ?? []).length;
  const latinChars = (text.match(/[A-Za-z]/g) ?? []).length;
  const lang: "en" | "zh" = cjkChars > latinChars * 0.25 ? "zh" : "en";

  const weight = new Map<string, number>(); // "font|size" -> characters
  for (const r of allRuns) {
    if (isMono(r.font) || r.y < H * 0.08 || r.y > H * 0.93) continue;
    const n = r.text.replace(/\s/g, "").length;
    const key = `${r.font}|${round(r.size, 0.25)}`;
    weight.set(key, (weight.get(key) ?? 0) + n);
  }
  const [bodyKey] = [...weight.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["|10"];
  const bodyFontName = bodyKey.split("|")[0];
  const bodySize = Number(bodyKey.split("|")[1]) || 10;
  // The Latin body font decides between the two font sets (in Chinese PDFs the
  // most common font is the CJK one, so look at Latin-only runs).
  const latinFont = (() => {
    const w = new Map<string, number>();
    for (const r of allRuns) {
      if (isMono(r.font) || Math.abs(r.size - bodySize) > 0.6) continue;
      const n = (r.text.match(/[A-Za-z]/g) ?? []).length;
      if (n) w.set(r.font, (w.get(r.font) ?? 0) + n);
    }
    return [...w.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? bodyFontName;
  })();
  const fontSet: LayoutSpec["fontSet"] = isTimesLike(latinFont) ? "times" : "lm";
  report.push(`正文：${latinFont || "未知字体"} ${bodySize.toFixed(1)}pt → ${fontSet === "times" ? "Times 系" : "Latin Modern"}`);

  // ---- problem titles ------------------------------------------------------
  type Title = {
    page: number;
    letter: string;
    title: string;
    layout: LayoutSpec["titleLayout"];
    size: number;
    font: string;
    rows: Row[];
    problemWord: string;
  };
  const titles: Title[] = [];
  for (const rows of rowsByPage) {
    const top = rows.filter((r) => r.y < H * 0.45);
    for (let i = 0; i < top.length; i++) {
      const r = top[i];
      if (r.size < bodySize * 1.2) continue;
      const t = r.text;
      // Only a single-segment row can be centred ("A Title ... Time limit" is not).
      const centred = r.segs.length === 1 && Math.abs((r.x0 + r.x1) / 2 - W / 2) < W * 0.05;
      let m: RegExpMatchArray | null;
      // "Problem A. Title" / "Problem A: Title" / "题目 A. 标题"
      if ((m = t.match(new RegExp(`^(\\S+)\\s*(${LETTER})\\s*[.．:：]\\s*(.+)$`))) && PROBLEM_WORD.test(m[1])) {
        titles.push({ page: r.page, letter: m[2], title: m[3], layout: "olymp", size: r.size, font: r.runs[0].font, rows: [r], problemWord: m[1] });
        break;
      }
      // "Problem A" (centred) then the title on the next row(s)
      if ((m = t.match(new RegExp(`^(\\S+)\\s*(${LETTER})$`))) && PROBLEM_WORD.test(m[1])) {
        const next = top[i + 1];
        if (next && next.y - r.y < r.size * 3 && next.size >= bodySize) {
          titles.push({
            page: r.page,
            letter: m[2],
            title: next.text,
            layout: centred ? "centered" : "olymp",
            size: r.size,
            font: r.runs[0].font,
            rows: [r, next],
            problemWord: m[1],
          });
          break;
        }
      }
      // "A   Title" (big letter and title on one row, Kattis regional look)
      if (!centred && r.x0 < W * 0.25) {
        const first = r.segs[0];
        const lm = first.text.match(new RegExp(`^(${LETTER})\\s+(.+)$`));
        const letter = lm ? lm[1] : new RegExp(`^${LETTER}$`).test(first.text) && r.segs[1] ? first.text : null;
        const title = lm ? lm[2] : letter ? r.segs[1].text : "";
        if (letter && title && r.size >= bodySize * 1.35) {
          titles.push({ page: r.page, letter, title, layout: "inline", size: r.size, font: r.runs[0].font, rows: [r], problemWord: "" });
          break;
        }
      }
    }
  }
  // Keep the most common layout (a stray big "A Note" row must not win).
  const layoutVotes = new Map<string, number>();
  for (const t of titles) layoutVotes.set(t.layout, (layoutVotes.get(t.layout) ?? 0) + 1);
  const titleLayout = ([...layoutVotes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "inline") as LayoutSpec["titleLayout"];
  const probs = titles.filter((t) => t.layout === titleLayout);
  const titlePages = new Set(probs.map((t) => t.page));
  const firstProblemPage = probs[0]?.page ?? 0;
  if (probs.length) {
    const kind = { inline: "“A  标题”与右侧时限", centered: "居中的“Problem A / 标题 / 时限”", olymp: "“Problem A. 标题”" }[titleLayout];
    report.push(`找到 ${probs.length} 道题（${probs[0].letter}–${probs[probs.length - 1].letter}），标题样式：${kind}`);
  } else report.push("没有找到题目标题，下面的结果可能不准。");

  const titleSize = median(probs.map((t) => t.size));
  const titleFont = probs[0]?.font ?? "";
  const problemWord = probs.find((t) => t.problemWord)?.problemWord ?? (lang === "zh" ? "题目" : "Problem");

  // ---- header / footer rows ---------------------------------------------
  // A row near the top / bottom whose text (digits masked) repeats on many
  // pages is running header / footer material.
  const norm = (s: string) => s.replace(/\d+/g, "#").replace(/\s+/g, " ").trim();
  const contentPages = pages.filter((p) => p.index >= firstProblemPage);
  const repeated = (pred: (r: Row) => boolean) => {
    const count = new Map<string, Set<number>>();
    for (const r of allRows) {
      if (!pred(r) || r.page < firstProblemPage) continue;
      const k = norm(r.text);
      if (!count.has(k)) count.set(k, new Set());
      count.get(k)!.add(r.page);
    }
    const need = Math.max(2, contentPages.length * 0.35);
    return new Set([...count.entries()].filter(([, s]) => s.size >= need).map(([k]) => k));
  };
  // On a page that starts a problem, the header is above the title (the
  // limits next to the title repeat on every such page too).
  const titleTop = new Map(probs.map((t) => [t.page, t.rows[0].y - t.size]));
  const LIMIT_ROW = /^(time limit|memory limit|input file|output file|时间限制|空间限制|内存限制|输入文件|输出文件)/i;
  const headerCandidate = (r: Row) => r.y < H * 0.14 && r.y < (titleTop.get(r.page) ?? Infinity) && !LIMIT_ROW.test(r.text);
  const headerKeys = repeated(headerCandidate);
  const isHeaderRow = (r: Row) => headerCandidate(r) && headerKeys.has(norm(r.text));
  // Footer: rows at the very bottom that carry a page number, or repeat.
  const footerKeys = repeated((r) => r.y > H * 0.86);
  const isFooterRow = (r: Row) =>
    r.y > H * 0.86 &&
    (footerKeys.has(norm(r.text)) ||
      r.segs.some((s) => /^\d{1,3}$/.test(s.text)) ||
      /page\s*\d+\s*(of|\/)\s*\d+|第\s*\d+\s*页/i.test(r.text));
  const content = (rows: Row[]) => rows.filter((r) => !isHeaderRow(r) && !isFooterRow(r));

  // ---- margins ------------------------------------------------------------
  const pageContent = contentPages.map((p) => ({ p, rows: content(rowsByPage[p.index]) })).filter((x) => x.rows.length > 4);
  const lefts: number[] = [];
  const rights: number[] = [];
  for (const { rows } of pageContent) {
    for (const r of rows) {
      if (Math.abs(r.size - bodySize) > 0.6) continue;
      lefts.push(round(r.x0, 0.5));
      rights.push(r.x1);
    }
  }
  // Most rows start at the left margin; the right margin is where justified rows end.
  const mode = (xs: number[]) => {
    const c = new Map<number, number>();
    for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? NaN;
  };
  const left = mode(lefts);
  const right = W - median(rights.filter((x) => x > W * 0.75).map((x) => round(x, 0.5)).filter((x, _, a) => x >= median(a) - 2));
  const marginX = Number.isFinite(left) ? (Number.isFinite(right) ? (left + right) / 2 : left) / CM : 2;
  // Typst's text box spans cap height above the baseline (top-edge: cap-height).
  const tops = pageContent.map(({ rows }) => rows[0].y - rows[0].size * 0.7);
  const bottoms = pageContent.map(({ rows }) => rows[rows.length - 1].y);
  const marginTop = (median(tops) || 2.3 * CM) / CM;
  // Full pages end at the bottom margin, short ones (end of a problem) above
  // it: take the lowest baseline, ignoring a single outlier.
  const sortedB = [...bottoms].sort((a, b) => b - a);
  const bottomLine = sortedB[sortedB.length > 3 ? 1 : 0] ?? H - 2.2 * CM;
  let marginBottom = (H - bottomLine) / CM;
  // No page is full (short problems): the bottom margin cannot be measured.
  const unknownBottom = marginBottom > Math.max(4, marginTop * 1.6);
  report.push(
    `页边距：左右 ${marginX.toFixed(2)} cm，上 ${marginTop.toFixed(2)} cm，` +
      (unknownBottom ? "下边距无法判断（没有排满的页），用默认值" : `下 ${marginBottom.toFixed(2)} cm`),
  );

  // ---- section headings, labels -----------------------------------------
  const labels: Partial<Record<LabelKey, string>> = {};
  const sectionSizes: number[] = [];
  const sectionFonts: string[] = [];
  for (const r of allRows) {
    if (r.segs.length !== 1 || r.page < firstProblemPage) continue;
    const t = r.text.replace(/[:：]$/, "").trim();
    for (const [key, re] of SECTION_PATTERNS) {
      if (!re.test(t)) continue;
      const font = r.runs[0].font;
      if (!(isBold(font) || r.size > bodySize * 1.08)) continue;
      sectionSizes.push(r.size);
      sectionFonts.push(font);
      if (key === "examples") {
        labels[/s$/i.test(t) ? "examples" : "example"] = t;
      } else labels[key] = t;
    }
  }
  const sectionSize = median(sectionSizes) || bodySize * 1.2;
  const sectionFont = sectionFonts[0] ?? titleFont;
  const headingFont: LayoutSpec["headingFont"] = isSans(sectionFont || titleFont) ? "sans" : "serif";
  report.push(
    `小标题：${sectionFont || "未找到"} ${sectionSize.toFixed(1)}pt（${headingFont === "sans" ? "无衬线" : "衬线"}）；` +
      `题目标题 ${Number.isFinite(titleSize) ? titleSize.toFixed(1) : "?"}pt${isBold(titleFont) ? " 粗体" : ""}`,
  );

  // ---- samples ------------------------------------------------------------
  let sampleStyle: LayoutSpec["sampleStyle"] = "boxes";
  const sampleRow = allRows.find((r) => /^(sample input|example input|样例输入|输入样例)\s*#?\s*\d*$/i.test(r.segs[0]?.text ?? ""));
  const stdRow = allRows.find((r) => r.segs.length >= 2 && /standard input|标准输入|stdin/i.test(r.segs[0].text) && /standard output|标准输出|stdout/i.test(r.segs[1].text));
  if (stdRow && (!sampleRow || allRows.indexOf(stdRow) < allRows.indexOf(sampleRow))) {
    sampleStyle = "table";
    report.push("样例：“standard input | standard output” 表格");
  } else if (sampleRow) {
    sampleStyle = "boxes";
    const inLabel = sampleRow.segs[0].text.replace(/\s*#?\s*\d*$/, "");
    labels.sampleInput = inLabel;
    const out = sampleRow.segs[1]?.text.replace(/\s*#?\s*\d*$/, "");
    if (out) labels.sampleOutput = out;
    report.push(`样例：“${inLabel} 1 | ${out ?? "…"} 1” 分组框`);
  }
  const interRow = allRows.find((r) => /^(sample interaction|样例交互)\s*#?\s*\d*$/i.test(r.text));
  if (interRow) labels.sampleInteraction = interRow.text.replace(/\s*#?\s*\d*$/, "");

  // ---- limits -------------------------------------------------------------
  let showMemoryLimit = false;
  let showIOFiles = false;
  for (const t of allRows.flatMap((r) => r.segs.map((g) => g.text))) {
    let m: RegExpMatchArray | null;
    if ((m = t.match(/^(time limit|时间限制|ограничение по времени)\s*[:：]?/i))) labels.timeLimit = m[1];
    if ((m = t.match(/^(memory limit|空间限制|内存限制|ограничение по памяти)\s*[:：]?/i))) {
      labels.memoryLimit = m[1];
      showMemoryLimit = true;
    }
    if ((m = t.match(/^(input file|输入文件|имя входного файла)\s*[:：]/i))) {
      labels.inputFile = m[1];
      showIOFiles = true;
    }
    if ((m = t.match(/^(output file|输出文件|имя выходного файла)\s*[:：]/i))) labels.outputFile = m[1];
  }
  if (problemWord) labels.problem = problemWord;

  // ---- header ---------------------------------------------------------------
  let headerStyle: LayoutSpec["headerStyle"] = "none";
  let headerText = "";
  let headerRule = false;
  let headerCrop: Detected["headerCrop"] = null;
  const sample = contentPages.find((p) => !titlePages.has(p.index)) ?? contentPages[0];
  if (sample) {
    const hRows = rowsByPage[sample.index].filter(isHeaderRow);
    const firstContent = content(rowsByPage[sample.index])[0];
    const contentTop = firstContent ? firstContent.y - firstContent.size : H * 0.12;
    const above = (b: Box) => b.y1 <= contentTop - 2;
    const rules = sample.boxes.filter((b) => above(b) && b.kind === "path" && b.y1 - b.y0 < 1.5 && b.x1 - b.x0 > W * 0.5);
    const art = sample.boxes.filter((b) => above(b) && (b.kind === "image" || (b.y1 - b.y0 > 1.5 && b.x1 - b.x0 < W * 0.9)));
    headerRule = rules.length > 0;
    if (art.length >= 1 && (hRows.length === 0 || art.length > 3)) {
      // A logo (possibly with text drawn next to it): crop the whole header.
      const items = [...art, ...hRows.map((r) => ({ x0: r.x0, x1: r.x1, y0: r.y - r.size, y1: r.y + r.size * 0.3 }))];
      headerCrop = {
        page: sample.index,
        x0: Math.max(0, Math.min(...items.map((b) => b.x0)) - 2),
        x1: Math.min(W, Math.max(...items.map((b) => b.x1)) + 2),
        y0: Math.max(0, Math.min(...items.map((b) => b.y0)) - 2),
        y1: Math.max(...items.map((b) => b.y1)) + 2,
      };
      headerStyle = "center";
      report.push("页眉：图形（标志），可截取为页眉图片");
    } else if (hRows.length) {
      const r0 = hRows[0];
      if (hRows.length === 1 && r0.segs.length >= 2) {
        headerStyle = "split";
        headerText = r0.segs[0].text;
        report.push(`页眉：左右两栏（“${headerText}” … “${r0.segs[r0.segs.length - 1].text}”）`);
      } else {
        headerStyle = "center";
        headerText = hRows.map((r) => r.text).join("\n");
        report.push(`页眉：居中文字（${hRows.map((r) => `“${r.text}”`).join(" / ")}）`);
      }
    } else report.push("页眉：无");
    if (headerRule) report.push("页眉下有横线");
  }

  // ---- footer ---------------------------------------------------------------
  let footerStyle: LayoutSpec["footerStyle"] = "outer";
  let footerText = "";
  let footerItalic = false;
  const footerOf = (pi: number) => rowsByPage[pi]?.filter(isFooterRow) ?? [];
  const numSide = (pi: number): "left" | "right" | "center" | null => {
    for (const r of footerOf(pi)) {
      for (const s of r.segs) {
        if (!/^\d{1,3}$/.test(s.text)) continue;
        const mid = (s.x0 + s.x1) / 2;
        return mid < W * 0.35 ? "left" : mid > W * 0.65 ? "right" : "center";
      }
    }
    return null;
  };
  const fPages = contentPages.map((p) => p.index).filter((i) => footerOf(i).length);
  const pageOf = fPages.some((i) => footerOf(i).some((r) => /page\s*\d+\s*(of|\/)\s*\d+|第\s*\d+\s*页/i.test(r.text)));
  if (pageOf) {
    footerStyle = "page-of";
    report.push("页脚：“Page N of M”");
  } else if (fPages.length) {
    // pdf page index is 0-based: even index = odd page number.
    const odd = fPages.filter((i) => i % 2 === 0).map(numSide);
    const even = fPages.filter((i) => i % 2 === 1).map(numSide);
    const oddSide = odd.find((s) => s) ?? null;
    const evenSide = even.find((s) => s) ?? null;
    if (oddSide === "center" || (oddSide === null && evenSide === "center")) footerStyle = "center";
    else if (oddSide && evenSide && oddSide !== evenSide) footerStyle = "alternate";
    else footerStyle = "outer";
    // Label next to the page number, on a page that starts a problem.
    const pr = probs.find((t) => footerOf(t.page).length) ?? null;
    const labelSeg = pr
      ? footerOf(pr.page)
          .flatMap((r) => r.segs)
          .find((s) => !/^\d{1,3}$/.test(s.text))
      : undefined;
    if (labelSeg && pr) {
      let t = labelSeg.text;
      const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (pr.title && t.includes(pr.title)) t = t.replace(pr.title, "{title}");
      t = t.replace(new RegExp(`${esc(problemWord)}\\s*${esc(pr.letter)}\\b`), "{problem} {letter}");
      if (!t.includes("{letter}")) t = t.replace(new RegExp(`\\b${esc(pr.letter)}\\b`), "{letter}");
      t = t.replace(/\{letter\}\s*[:：]\s*/, "{letter}: ");
      footerText = t;
      footerItalic = isItalic(
        footerOf(pr.page)
          .flatMap((r) => r.runs)
          .find((r) => labelSeg.text.startsWith(r.text.trim().slice(0, 4)))?.font ?? "",
      );
    }
    const where = { alternate: "奇偶页交替", outer: "页码始终在右侧", center: "页码居中", "page-of": "" }[footerStyle];
    report.push(`页脚：${where}${footerText ? `，文字“${footerText}”${footerItalic ? "（斜体）" : ""}` : ""}`);
  }

  // ---- blank pages, cover -----------------------------------------------
  let blankPageText = "";
  let oddPageStart = false;
  for (const rows of rowsByPage) {
    if (rows.length > 0 && rows.length <= 3) {
      const r = rows.find((r) => /blank|留空|空白|intentionally/i.test(r.text));
      if (r) {
        blankPageText = r.text;
        oddPageStart = true;
      }
    }
  }
  if (!oddPageStart && probs.length >= 3 && probs.every((t) => t.page % 2 === probs[0].page % 2)) {
    const emptyPages = pages.filter((p) => p.index > firstProblemPage && content(rowsByPage[p.index]).length === 0).length;
    if (emptyPages > 0) oddPageStart = true;
  }
  if (oddPageStart) report.push(`每题从奇数页开始${blankPageText ? `，空白页写“${blankPageText}”` : ""}`);

  const cover = firstProblemPage > 0;
  let contestTitle = "";
  if (cover) {
    const coverRows = rowsByPage[0].filter((r) => r.y < H * 0.5);
    const biggest = Math.max(0, ...coverRows.map((r) => r.size));
    contestTitle = coverRows
      .filter((r) => r.size > biggest * 0.9)
      .map((r) => r.text)
      .join(" ");
  }

  // ---- assemble -------------------------------------------------------------
  const preset = PRESETS[titleLayout === "olymp" ? "classic" : titleLayout === "centered" ? "wf" : "modern"].layout;
  const defaults = DEFAULT_LABELS[lang];
  const changedLabels: Partial<Record<LabelKey, string>> = {};
  for (const [k, v] of Object.entries(labels) as [LabelKey, string][]) {
    if (v && v !== defaults[k] && v.toLowerCase() !== (defaults[k] ?? "").toLowerCase()) changedLabels[k] = v;
  }
  if (Object.keys(changedLabels).length)
    report.push(`标签文字：${Object.entries(changedLabels).map(([k, v]) => `${k}=“${v}”`).join("，")}`);

  const clamp = (v: number, lo: number, hi: number, dflt: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt);
  const layout: LayoutSpec = {
    ...preset,
    fontSet,
    headingFont,
    marginX: round(clamp(marginX, 0.8, 5, preset.marginX), 0.05),
    marginTop: round(clamp(marginTop, 0.8, 6, preset.marginTop), 0.05),
    marginBottom: unknownBottom ? preset.marginBottom : round(clamp(marginBottom, 0.8, 6, preset.marginBottom), 0.05),
    titleLayout,
    titleSize: round(clamp(titleSize, 8, 40, preset.titleSize), 0.1),
    titleBold: titleFont ? isBold(titleFont) : preset.titleBold,
    sectionSize: round(clamp(sectionSize, 7, 30, preset.sectionSize), 0.1),
    sampleStyle,
    headerStyle,
    headerRule,
    footerStyle,
    footerText,
    footerItalic,
    blankPageText,
    labels: changedLabels,
  };
  const paper = Math.abs(W - 612) < 4 && Math.abs(H - 792) < 4 ? "us-letter" : "a4";
  const settings: Partial<ContestSettings> = {
    lang,
    paper,
    fontSize: round(clamp(bodySize, 7, 16, 10), 0.5),
    oddPageStart,
    showMemoryLimit,
    showIOFiles,
    cover,
    ...(headerText ? { headerText } : {}),
    ...(contestTitle ? { title: contestTitle } : {}),
  };
  return {
    layout,
    settings,
    problems: probs.map((t) => ({ letter: t.letter, title: t.title, page: t.page })),
    headerCrop,
    report,
    confidence: probs.length >= 1 ? "high" : "low",
  };
}

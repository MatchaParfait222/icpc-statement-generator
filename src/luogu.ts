// Parses the text of Luogu's "复制 Markdown" button into problems.
//
// Current Luogu (ProblemContentBlock.getMarkdown) produces, in Chinese or
// English UI:
//   # P1001 A+B Problem
//   ## 题目背景 | Backstory               (optional)
//   ## 题目描述 | Description             ("无" / "N/A" when empty)
//   ## 输入格式 | Input Format
//   ## 输出格式 | Output Format
//   ## 输入输出样例 #1 | I/O Examples #1
//   ### 输入 #1 | Input #1      + fenced block (backticks escaped as \`)
//   ### 输出 #1 | Output #1     + fenced block
//   ## 说明/提示 | Hint                   (optional)
// Older Luogu used "## 样例 #1", "### 样例输入 #1", "### 样例输出 #1" and
// "## 提示"; those are accepted too, as are several problems pasted at once.

export interface LuoguProblem {
  pid: string;
  title: string;
  legend: string;
  input: string;
  output: string;
  notes: string;
  samples: { input: string; output: string }[];
}

type Section = "background" | "description" | "input" | "output" | "samples" | "hint" | "translation";

const SECTION: [Section, RegExp][] = [
  ["background", /^(题目背景|背景|backstory|background)$/i],
  ["description", /^(题目描述|题面描述|description|problem description|statement)$/i],
  ["input", /^(输入格式|输入描述|input format|input)$/i],
  ["output", /^(输出格式|输出描述|output format|output)$/i],
  ["samples", /^(输入输出样例|样例|i\/o examples?|samples?|examples?)(\s*#\s*\d+)?$/i],
  ["hint", /^(说明\/提示|说明|提示|hints?|notes?)$/i],
  ["translation", /^(题意翻译|translation)$/i],
];
const SAMPLE_IN = /^(输入|样例输入|输入样例|input|sample input)\s*#?\s*\d*$/i;
const SAMPLE_OUT = /^(输出|样例输出|输出样例|output|sample output)\s*#?\s*\d*$/i;
const EMPTY = /^(无|N\/A|none)$/i;

/** Problem ids such as P1001, B2001, CF1A, CF1234E2, AT_abc300_a, SP1, UVA100, U289746, T123. */
const PID = /^((?:P|B|U|T|CF|SP|UVA|AT_)[A-Za-z0-9_]*\d[A-Za-z0-9_]*)\s+/;

interface Line {
  text: string;
  fenced: boolean; // inside (or delimiting) a code fence
}

function lines(text: string): Line[] {
  let fence: string | null = null;
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((t) => {
      const m = t.match(/^\s{0,3}(`{3,}|~{3,})/);
      if (m) {
        if (fence === null) fence = m[1];
        else if (m[1][0] === fence[0] && m[1].length >= fence.length && t.trim() === m[1]) {
          fence = null;
          return { text: t, fenced: true };
        }
        return { text: t, fenced: true };
      }
      return { text: t, fenced: fence !== null };
    });
}

const heading = (l: Line, level: number) => {
  if (l.fenced) return null;
  const m = l.text.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
  return m && m[1].length === level ? m[2].trim() : null;
};
const sectionOf = (title: string) => SECTION.find(([, re]) => re.test(title))?.[0] ?? null;

const clean = (s: string) => {
  const t = s.replace(/^\n+|\s+$/g, "");
  return EMPTY.test(t.trim()) ? "" : t;
};

/** The contents of the fenced blocks in `body`, in order (Luogu escapes ` as \`). */
function fencedBlocks(body: Line[]): string[] {
  const out: string[] = [];
  let cur: string[] | null = null;
  let fence = "";
  for (const l of body) {
    const m = l.text.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (cur === null) {
      if (m) {
        cur = [];
        fence = m[1];
      }
    } else if (m && m[1][0] === fence[0] && m[1].length >= fence.length && l.text.trim() === m[1]) {
      out.push(cur.join("\n").replace(/\\`/g, "`"));
      cur = null;
    } else cur.push(l.text);
  }
  return out;
}

function parseOne(block: Line[]): LuoguProblem | null {
  let title = "";
  let pid = "";
  const parts: Partial<Record<Section, Line[]>> = {};
  const samples: { input: string; output: string }[] = [];
  let cur: Section | null = null;
  let sampleBody: Line[] = [];
  const flushSample = () => {
    if (cur !== "samples") return;
    // Within one "## 输入输出样例 #k": "### 输入 #k" block then "### 输出 #k" block.
    let input: string | null = null;
    let output: string | null = null;
    let sub: "in" | "out" | null = null;
    let buf: Line[] = [];
    const take = () => {
      const code = fencedBlocks(buf)[0] ?? "";
      if (sub === "in") input = code;
      else if (sub === "out") output = code;
      buf = [];
    };
    for (const l of sampleBody) {
      const h = heading(l, 3);
      if (h !== null && (SAMPLE_IN.test(h) || SAMPLE_OUT.test(h))) {
        take();
        sub = SAMPLE_IN.test(h) ? "in" : "out";
      } else buf.push(l);
    }
    take();
    if (input === null && output === null) {
      // No sub-headings: first block is input, second output.
      const [a, b] = fencedBlocks(sampleBody);
      if (a !== undefined) samples.push({ input: a, output: b ?? "" });
    } else samples.push({ input: input ?? "", output: output ?? "" });
    sampleBody = [];
  };
  for (const l of block) {
    const h1 = heading(l, 1);
    if (h1 !== null && !title) {
      const m = h1.match(PID);
      pid = m ? m[1] : "";
      title = m ? h1.slice(m[0].length).trim() : h1;
      continue;
    }
    const h2 = heading(l, 2);
    const sec = h2 !== null ? sectionOf(h2) : null;
    if (sec) {
      flushSample();
      cur = sec;
      if (sec !== "samples") parts[sec] = parts[sec] ?? [];
      continue;
    }
    if (cur === "samples") sampleBody.push(l);
    else if (cur) parts[cur]!.push(l);
  }
  flushSample();
  const text = (s: Section) => clean((parts[s] ?? []).map((l) => l.text).join("\n"));
  const found = (["description", "input", "output"] as Section[]).filter((s) => parts[s]).length;
  if (found < 2 && !(found >= 1 && samples.length)) return null;
  return {
    pid,
    title,
    legend: [text("background"), text("description")].filter(Boolean).join("\n\n"),
    input: text("input"),
    output: text("output"),
    notes: text("hint"),
    samples,
  };
}

/** Problems in a Luogu "复制 Markdown" text, or null if it does not look like one. */
export function parseLuogu(text: string): LuoguProblem[] | null {
  const ls = lines(text);
  // Split on top-level "# " headings (several problems may be pasted at once).
  const blocks: Line[][] = [];
  for (const l of ls) {
    if (heading(l, 1) !== null || blocks.length === 0) blocks.push([]);
    blocks[blocks.length - 1].push(l);
  }
  const probs = blocks.map(parseOne).filter((p): p is LuoguProblem => p !== null);
  return probs.length ? probs : null;
}

/** Remote images referenced by Markdown image syntax, e.g. Luogu's image hosting. */
export function remoteImages(md: string): string[] {
  const urls = new Set<string>();
  for (const m of md.matchAll(/!\[[^\]]*\]\(\s*<?(https?:\/\/[^\s)>]+)>?(?:\s+"[^"]*")?\s*\)/g)) urls.add(m[1]);
  return [...urls];
}

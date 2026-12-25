// Data model of a contest document. Everything is plain JSON so it can be
// saved to IndexedDB and exported / imported as a single file.

/** Layout preset. "custom" = edited by hand or imported from a PDF. */
export type StyleName = "modern" | "classic" | "wf" | "custom";
export type Lang = "en" | "zh";

export interface Sample {
  id: string;
  input: string;
  output: string;
  /** Used for interactive problems: lines starting with "<" are read by the
   * contestant's program, lines starting with ">" are written by it. */
  interaction: string;
  /** Markdown explanation shown below the sample (optional). */
  explanation: string;
}

export interface Problem {
  id: string;
  title: string;
  /** Empty = automatic (A, B, C, ...). */
  letter: string;
  timeLimit: string;
  memoryLimit: string;
  inputFile: string;
  outputFile: string;
  interactive: boolean;
  legend: string;
  input: string;
  output: string;
  interaction: string;
  notes: string;
  samples: Sample[];
}

export interface ImageAsset {
  id: string;
  /** File name used to reference it from Markdown, e.g. `![](tree.png)`. */
  name: string;
  mime: string;
  /** base64 (no data: prefix) */
  data: string;
}

export type LabelKey =
  | "problem"
  | "problems"
  | "input"
  | "output"
  | "interaction"
  | "note"
  | "example"
  | "examples"
  | "sampleInput"
  | "sampleOutput"
  | "sampleInteraction"
  | "timeLimit"
  | "memoryLimit"
  | "inputFile"
  | "outputFile";

/**
 * Everything that differs between ICPC statement layouts. The presets
 * (modern / classic / wf) are just values of this; PDF import fills it in.
 */
export interface LayoutSpec {
  /** "lm": Latin Modern (TeX look); "times": Times / Helvetica / Courier
   * look (TeX Gyre Termes / Heros / Cursor). */
  fontSet: "lm" | "times";
  /** Font of problem titles and section headings. */
  headingFont: "sans" | "serif";
  marginX: number; // cm
  marginTop: number; // cm
  marginBottom: number; // cm
  /**
   * inline:   "A   Title"              limits at the right (ICPC Asia / BAPC)
   * centered: "Problem A" / Title / limits, centred lines (World Finals)
   * olymp:    "Problem A. Title" + limits table (NEERC / olymp.sty)
   */
  titleLayout: "inline" | "centered" | "olymp";
  titleSize: number; // pt
  titleBold: boolean;
  sectionSize: number; // pt
  /** boxes: "Sample Input 1 | Sample Output 1" per sample; table: one
   * "standard input | standard output" table with all samples. */
  sampleStyle: "boxes" | "table";
  /** center: header text / image centred; split: contest name left, date
   * right, with a rule; none. */
  headerStyle: "center" | "split" | "none";
  /** Rule below the header. */
  headerRule: boolean;
  /**
   * alternate: footer text and page number swap sides on even pages
   * outer:     footer text left, page number right on every page
   * page-of:   "Page N of M" centred
   * center:    page number centred
   */
  footerStyle: "alternate" | "outer" | "page-of" | "center";
  /** Footer text; {letter} and {title} are replaced. Empty = none. */
  footerText: string;
  footerItalic: boolean;
  /** Printed on pages left empty by "每题从奇数页开始". */
  blankPageText: string;
  /** Overrides of the built-in label texts (per language). */
  labels: Partial<Record<LabelKey, string>>;
}

/** Default text of the pages left empty by "每题从奇数页开始" (printed in
 * Chinese as BLANK_ZH when the statement language is Chinese). */
export const BLANK_EN = "This page is intentionally left blank.";
export const BLANK_ZH = "本页有意留空。";

export const PRESETS: Record<Exclude<StyleName, "custom">, { name: string; desc: string; layout: LayoutSpec; fontSize: number }> = {
  modern: {
    name: "Modern",
    desc: "ICPC 区域赛 / NWERC / BAPC：“A　Title”大标题，时限在右上角，奇偶页交替页脚。",
    fontSize: 10,
    layout: {
      fontSet: "lm",
      headingFont: "sans",
      marginX: 1.9,
      marginTop: 2.3,
      marginBottom: 2.2,
      titleLayout: "inline",
      titleSize: 17.5,
      titleBold: true,
      sectionSize: 12,
      sampleStyle: "boxes",
      headerStyle: "center",
      headerRule: false,
      footerStyle: "alternate",
      footerText: "{problem} {letter}: {title}",
      footerItalic: true,
      blankPageText: BLANK_EN,
      labels: {},
    },
  },
  classic: {
    name: "Classic",
    desc: "NEERC / Petrozavodsk（olymp.sty）：“Problem A. Title”与时空限制表，“standard input | standard output”样例表。",
    fontSize: 10.5,
    layout: {
      fontSet: "lm",
      headingFont: "serif",
      marginX: 2,
      marginTop: 2.5,
      marginBottom: 2.2,
      titleLayout: "olymp",
      titleSize: 15.2,
      titleBold: true,
      sectionSize: 12.5,
      sampleStyle: "table",
      headerStyle: "split",
      headerRule: true,
      footerStyle: "page-of",
      footerText: "",
      footerItalic: false,
      blankPageText: BLANK_EN,
      labels: {},
    },
  },
  wf: {
    name: "World Finals",
    desc: "ICPC 全球总决赛（Kattis problemtools）：居中的“Problem A / 标题 / Time limit”，Times 正文，Helvetica 小标题。",
    fontSize: 11,
    layout: {
      fontSet: "times",
      headingFont: "sans",
      marginX: 2.54,
      marginTop: 3.3,
      marginBottom: 2.3,
      titleLayout: "centered",
      titleSize: 20.7,
      titleBold: false,
      sectionSize: 12,
      sampleStyle: "boxes",
      headerStyle: "center",
      headerRule: false,
      footerStyle: "outer",
      footerText: "{problem} {letter}: {title}",
      footerItalic: true,
      blankPageText: BLANK_EN,
      labels: {},
    },
  },
};

export interface ContestSettings {
  style: StyleName;
  layout: LayoutSpec;
  lang: Lang;
  paper: "a4" | "us-letter";
  title: string;
  subtitle: string;
  date: string;
  location: string;
  /** Text shown in the page header when no header image is set. Empty = title. */
  headerText: string;
  /** Name of an uploaded image to show in the page header (optional). */
  headerImage: string;
  /** Names of uploaded images shown on the cover page. */
  coverImages: string[];
  coverImageHeight: number; // cm
  cover: boolean;
  coverProblemList: boolean;
  /** Markdown page after the cover (e.g. copyright / instructions). */
  frontMatter: string;
  frontMatterTitle: string;
  /** Every problem starts on an odd page (for duplex printing). */
  oddPageStart: boolean;
  showMemoryLimit: boolean;
  showIOFiles: boolean;
  fontSize: number; // pt
}

export interface ContestDoc {
  version: 1;
  id: string;
  settings: ContestSettings;
  problems: Problem[];
  images: ImageAsset[];
}

export const uid = (): string =>
  Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function newSample(partial: Partial<Sample> = {}): Sample {
  return { id: uid(), input: "", output: "", interaction: "", explanation: "", ...partial };
}

export function newProblem(partial: Partial<Problem> = {}): Problem {
  return {
    id: uid(),
    title: "New Problem",
    letter: "",
    timeLimit: "1",
    memoryLimit: "1024",
    inputFile: "",
    outputFile: "",
    interactive: false,
    legend: "",
    input: "",
    output: "",
    interaction: "",
    notes: "",
    samples: [newSample()],
    ...partial,
  };
}

export function defaultSettings(): ContestSettings {
  return {
    style: "modern",
    layout: structuredClone(PRESETS.modern.layout),
    lang: "en",
    paper: "a4",
    title: "The 2026 ICPC Regional Contest",
    subtitle: "",
    date: "",
    location: "",
    headerText: "",
    headerImage: "",
    coverImages: [],
    coverImageHeight: 3,
    cover: true,
    coverProblemList: true,
    frontMatter: "",
    frontMatterTitle: "",
    oddPageStart: false,
    showMemoryLimit: true,
    showIOFiles: false,
    fontSize: 10,
  };
}

export function newContest(): ContestDoc {
  return {
    version: 1,
    id: uid(),
    settings: defaultSettings(),
    problems: [newProblem({ title: "A Plus B" })],
    images: [],
  };
}

export function problemLetter(index: number): string {
  // A..Z, then AA, AB, ...
  let s = "";
  let n = index;
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

/** Fill in missing fields of a (possibly older / hand-written) document. */
export function normalizeContest(raw: unknown): ContestDoc {
  const r = (raw ?? {}) as Partial<ContestDoc>;
  if (!r || typeof r !== "object" || !Array.isArray(r.problems))
    throw new Error("不是有效的比赛文件（缺少 problems 数组）");
  return {
    version: 1,
    id: typeof r.id === "string" ? r.id : uid(),
    settings: normalizeSettings(r.settings),
    problems: r.problems.map((p) =>
      newProblem({
        ...p,
        samples: Array.isArray(p.samples) ? p.samples.map((s) => newSample(s)) : [],
      }),
    ),
    images: Array.isArray(r.images) ? r.images : [],
  };
}

function normalizeSettings(raw: Partial<ContestSettings> | undefined): ContestSettings {
  const base = defaultSettings();
  const s = { ...base, ...(raw ?? {}) } as ContestSettings;
  const preset = s.style in PRESETS ? PRESETS[s.style as keyof typeof PRESETS] : PRESETS.modern;
  if (!(s.style in PRESETS) && s.style !== "custom") s.style = "modern";
  // Documents from before layouts existed only have `style`.
  s.layout = { ...preset.layout, ...(raw?.layout ?? {}), labels: { ...(raw?.layout?.labels ?? {}) } };
  return s;
}

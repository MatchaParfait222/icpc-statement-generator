// Data model of a contest document. Everything is plain JSON so it can be
// saved to IndexedDB and exported / imported as a single file.

export type StyleName = "modern" | "classic";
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

export interface ContestSettings {
  style: StyleName;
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
    settings: { ...defaultSettings(), ...(r.settings ?? {}) },
    problems: r.problems.map((p) =>
      newProblem({
        ...p,
        samples: Array.isArray(p.samples) ? p.samples.map((s) => newSample(s)) : [],
      }),
    ),
    images: Array.isArray(r.images) ? r.images : [],
  };
}

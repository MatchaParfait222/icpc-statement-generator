import { buildContest, type BuildOutput, type BuildScope } from "../build.ts";
import type { ContestDoc, ImageAsset } from "../types.ts";
import type { CompileJob, Diagnostic, WorkerResponse } from "./protocol.ts";

export interface CompileOutcome {
  ok: boolean;
  diagnostics: Diagnostic[];
  warnings: string[];
  svg?: string;
  pdf?: Uint8Array;
  ms: number;
}

type Listener = (status: string) => void;

const decoded = new Map<string, Uint8Array>();
function imageBytes(img: ImageAsset): Uint8Array {
  const key = img.id + ":" + img.data.length;
  let b = decoded.get(key);
  if (!b) {
    const bin = atob(img.data);
    b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    decoded.set(key, b);
  }
  return b;
}

export function prepare(
  doc: ContestDoc,
  scope: BuildScope = {},
): { built: BuildOutput; binaries: Record<string, Uint8Array> } {
  const built = buildContest(doc, scope);
  const binaries: Record<string, Uint8Array> = {};
  for (const name of built.images) {
    const img = doc.images.find((i) => i.name === name);
    if (img) binaries["/img/" + encodeURIComponent(name)] = imageBytes(img);
  }
  return { built, binaries };
}

/** Hides noise that is expected (e.g. CJK fonts not loaded for English-only documents). */
function filterDiagnostics(raw: Diagnostic[]): Diagnostic[] {
  const userFile = (p: string) => p.startsWith("/p/") || p.startsWith("/front");
  // An error inside a package/template is followed by "while calling" hints:
  // report it at the first user-written file in that chain.
  const ds = raw.map((d, i) => {
    if (d.severity !== "error" || userFile(d.path)) return d;
    for (let j = i + 1; j < raw.length && raw[j].severity === "hint"; j++)
      if (userFile(raw[j].path)) return { ...d, path: raw[j].path, range: raw[j].range };
    return d;
  });
  const seen = new Set<string>();
  return ds.filter((d) => {
    if (d.severity === "hint") return false;
    if (/unknown font family/.test(d.message)) return false;
    const k = d.severity + d.path + d.range + d.message;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export class CompilerClient {
  private worker: Worker;
  private seq = 0;
  private pending = new Map<number, (r: Extract<WorkerResponse, { type: "result" }>) => void>();
  private listeners = new Set<Listener>();
  ready: Promise<void>;
  status = "正在加载 Typst 编译器…";

  constructor() {
    this.worker = new Worker(new URL("./compiler.worker.ts", import.meta.url), { type: "module" });
    let resolveReady!: () => void;
    let rejectReady!: (e: Error) => void;
    this.ready = new Promise((res, rej) => {
      resolveReady = res;
      rejectReady = rej;
    });
    this.worker.onmessage = (ev: MessageEvent<WorkerResponse>) => {
      const m = ev.data;
      if (m.type === "ready") {
        this.setStatus("");
        resolveReady();
      } else if (m.type === "status") this.setStatus(m.status);
      else if (m.type === "fatal") {
        this.setStatus("编译器加载失败：" + m.message);
        rejectReady(new Error(m.message));
      } else if (m.type === "result") {
        this.setStatus("");
        const cb = this.pending.get(m.id);
        this.pending.delete(m.id);
        cb?.(m);
      }
    };
    this.worker.onerror = (e) => {
      this.setStatus("编译器出错：" + e.message);
      rejectReady(new Error(e.message));
    };
    const base = new URL(import.meta.env.BASE_URL, document.baseURI).href;
    this.worker.postMessage({ type: "init", base });
  }

  onStatus(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private setStatus(s: string) {
    this.status = s;
    for (const l of this.listeners) l(s);
  }

  async compile(doc: ContestDoc, format: "svg" | "pdf", scope: BuildScope = {}): Promise<CompileOutcome> {
    const t0 = performance.now();
    const { built, binaries } = prepare(doc, scope);
    const job: CompileJob = {
      id: ++this.seq,
      format,
      sources: built.sources,
      binaries,
      needsCJK: built.needsCJK,
      fontGroups: built.fontGroups,
    };
    const res = await new Promise<Extract<WorkerResponse, { type: "result" }>>((resolve) => {
      this.pending.set(job.id, resolve);
      this.worker.postMessage({ type: "compile", job });
    });
    return {
      ok: res.ok,
      diagnostics: filterDiagnostics(res.diagnostics),
      warnings: built.warnings,
      svg: res.svg,
      pdf: res.pdf,
      ms: Math.round(performance.now() - t0),
    };
  }
}

let shared: CompilerClient | null = null;
export function getCompiler(): CompilerClient {
  if (!shared) shared = new CompilerClient();
  return shared;
}

/// <reference lib="webworker" />
// Typst compiler running in a Web Worker so the editor stays responsive.

import {
  createTypstCompiler,
  createTypstRenderer,
  FetchPackageRegistry,
  loadFonts,
  MemoryAccessModel,
  type TypstCompiler,
  type TypstRenderer,
} from "@myriaddreamin/typst.ts";
import { CompileFormatEnum } from "@myriaddreamin/typst.ts/compiler";
import {
  disableDefaultFontAssets,
  withAccessModel,
  withPackageRegistry,
} from "@myriaddreamin/typst.ts/options.init";
import compilerWasmUrl from "@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm?url";
import rendererWasmUrl from "@myriaddreamin/typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm?url";

import icpcTyp from "../typst/icpc.typ?raw";
import mdTyp from "../typst/md.typ?raw";
import mainTyp from "../typst/main.typ?raw";
import type { WorkerRequest, WorkerResponse, CompileJob, Diagnostic } from "./protocol.ts";

const BASE_FONTS = [
  "lmroman10-regular.otf",
  "lmroman10-bold.otf",
  "lmroman10-italic.otf",
  "lmroman10-bolditalic.otf",
  "lmsans10-regular.otf",
  "lmsans10-bold.otf",
  "lmsans10-oblique.otf",
  "lmsans10-boldoblique.otf",
  "lmmono10-regular.otf",
  "lmmono10-italic.otf",
  "latinmodern-math.otf",
];
const CJK_FONTS = [
  "cjk/ICPCSerifSC-Regular.otf",
  "cjk/ICPCSerifSC-Bold.otf",
  "cjk/ICPCSansSC-Regular.otf",
  "cjk/ICPCSansSC-Bold.otf",
  "cjk/ICPCKaiSC-Regular.ttf",
];

/** Packages are served from our own site instead of packages.typst.org. */
class LocalPackageRegistry extends FetchPackageRegistry {
  constructor(
    am: MemoryAccessModel,
    private base: string,
  ) {
    super(am);
  }
  resolvePath(path: { name: string; version: string }): string {
    return `${this.base}typst-packages/preview/${path.name}-${path.version}.tar.gz`;
  }
}

let base = "";
let compiler: TypstCompiler | null = null;
let compilerHasCJK = false;
let renderer: TypstRenderer | null = null;
const fontCache = new Map<string, Uint8Array>();
let mapped = new Set<string>();

const post = (msg: WorkerResponse, transfer: Transferable[] = []) =>
  (self as unknown as Worker).postMessage(msg, transfer);

async function fetchFont(name: string): Promise<Uint8Array> {
  const hit = fontCache.get(name);
  if (hit) return hit;
  const res = await fetch(`${base}fonts/${name}`);
  if (!res.ok) throw new Error(`字体下载失败：${name} (${res.status})`);
  const buf = new Uint8Array(await res.arrayBuffer());
  fontCache.set(name, buf);
  return buf;
}

async function ensureCompiler(cjk: boolean): Promise<TypstCompiler> {
  if (compiler && (compilerHasCJK || !cjk)) return compiler;
  post({ type: "status", status: cjk ? "正在加载中文字体（约 19 MB，仅首次）…" : "正在加载 Typst 编译器…" });
  const fonts = await Promise.all([...BASE_FONTS, ...(cjk ? CJK_FONTS : [])].map(fetchFont));
  const c = createTypstCompiler();
  const am = new MemoryAccessModel();
  await c.init({
    getModule: () => fetch(compilerWasmUrl),
    beforeBuild: [
      disableDefaultFontAssets(),
      loadFonts(fonts),
      withAccessModel(am),
      withPackageRegistry(new LocalPackageRegistry(am, base)),
    ],
  });
  c.addSource("/template/icpc.typ", icpcTyp);
  c.addSource("/template/md.typ", mdTyp);
  c.addSource("/template/main.typ", mainTyp);
  compiler = c;
  compilerHasCJK = cjk;
  mapped = new Set();
  return c;
}

async function ensureRenderer(): Promise<TypstRenderer> {
  if (renderer) return renderer;
  const r = createTypstRenderer();
  await r.init({ getModule: () => fetch(rendererWasmUrl) });
  renderer = r;
  return r;
}

function syncFiles(c: TypstCompiler, job: CompileJob) {
  const next = new Set<string>();
  for (const [path, src] of Object.entries(job.sources)) {
    c.addSource(path, src);
    next.add(path);
  }
  for (const [path, data] of Object.entries(job.binaries)) {
    c.mapShadow(path, data);
    next.add(path);
  }
  for (const path of mapped) if (!next.has(path)) c.unmapShadow(path);
  mapped = next;
}

function toDiagnostics(raw: unknown[] | undefined): Diagnostic[] {
  return (raw ?? []).map((d) => {
    const x = d as Record<string, string>;
    return {
      severity: x.severity ?? "error",
      message: x.message ?? String(d),
      path: x.path ?? "",
      range: x.range ?? "",
    };
  });
}

async function compile(job: CompileJob) {
  const c = await ensureCompiler(job.needsCJK);
  syncFiles(c, job);
  const format = job.format === "pdf" ? CompileFormatEnum.pdf : CompileFormatEnum.vector;
  const res = await c.compile({
    mainFilePath: "/template/main.typ",
    format,
    diagnostics: "full",
    inputs: { cjk: compilerHasCJK ? "1" : "0" },
  });
  const diagnostics = toDiagnostics(res.diagnostics as unknown[]);
  if (!res.result) {
    post({ type: "result", id: job.id, ok: false, diagnostics });
    return;
  }
  if (job.format === "pdf") {
    // Copy before transferring: the result may be a view into WASM memory.
    const pdf = res.result.slice();
    post({ type: "result", id: job.id, ok: true, diagnostics, pdf }, [pdf.buffer]);
    return;
  }
  const r = await ensureRenderer();
  const svg = await r.runWithSession(async (session) => {
    r.manipulateData({ renderSession: session, action: "reset", data: res.result! });
    return r.renderSvg({
      renderSession: session,
      data_selection: { body: true, defs: true, css: false, js: false },
    });
  });
  post({ type: "result", id: job.id, ok: true, diagnostics, svg: stripSelectionLayer(svg) });
}

let queue: Promise<void> = Promise.resolve();

self.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  if (msg.type === "init") {
    base = msg.base;
    queue = queue.then(async () => {
      try {
        await ensureCompiler(false);
        await ensureRenderer();
        post({ type: "ready" });
      } catch (e) {
        post({ type: "fatal", message: String((e as Error)?.message ?? e) });
      }
    });
  } else if (msg.type === "compile") {
    queue = queue.then(async () => {
      try {
        await compile(msg.job);
      } catch (e) {
        post({
          type: "result",
          id: msg.job.id,
          ok: false,
          diagnostics: [{ severity: "error", message: String((e as Error)?.message ?? e), path: "", range: "" }],
        });
      }
    });
  }
};

/**
 * typst.ts puts an invisible HTML text layer (<foreignObject><div class="tsel">)
 * over every text run, for its own viewer script. Without that script the
 * layer only gets in the way: its divs are `position: fixed; width: 100%;
 * height: 100%` and covered the whole window, swallowing clicks on the
 * toolbar. It is also a large part of the SVG, so drop it.
 */
function stripSelectionLayer(svg: string): string {
  return svg.replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/g, "").replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, "");
}

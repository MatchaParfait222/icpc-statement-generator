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

import { fontFiles } from "./fonts.ts";

// Track the WebAssembly memories of this worker (compiler, renderer). They
// only ever grow (Typst's incremental-compilation caches keep growing while
// editing), and the compiler module is a singleton per worker, so the page
// replaces the whole worker once they get large (see client.ts).
const memories: WebAssembly.Memory[] = [];
const track = <T,>(r: T): T => {
  const inst = ((r as { instance?: WebAssembly.Instance }).instance ?? r) as WebAssembly.Instance;
  for (const v of Object.values(inst?.exports ?? {})) if (v instanceof WebAssembly.Memory) memories.push(v);
  return r;
};
{
  const wa = WebAssembly as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
  for (const name of ["instantiate", "instantiateStreaming"]) {
    const orig = wa[name];
    if (typeof orig === "function") wa[name] = (...a: unknown[]) => orig.apply(WebAssembly, a).then(track);
  }
}
const wasmMB = () => Math.round(memories.reduce((n, m) => n + m.buffer.byteLength, 0) / 2 ** 20);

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
let loadedGroups = new Set<string>();
let renderer: TypstRenderer | null = null;
const fontCache = new Map<string, Uint8Array>();
let mapped = new Set<string>();

const post = (msg: WorkerResponse, transfer: Transferable[] = []) =>
  (self as unknown as Worker).postMessage(msg.type === "result" ? { ...msg, memMB: wasmMB() } : msg, transfer);

async function fetchFont(name: string): Promise<Uint8Array> {
  const hit = fontCache.get(name);
  if (hit) return hit;
  const res = await fetch(`${base}fonts/${name}`);
  if (!res.ok) throw new Error(`字体下载失败：${name} (${res.status})`);
  const buf = new Uint8Array(await res.arrayBuffer());
  fontCache.set(name, buf);
  return buf;
}

/** (Re)creates the compiler when a job needs fonts it does not have yet.
 * Font groups are only ever added, so switching back and forth is cheap. */
async function ensureCompiler(requested: string[]): Promise<TypstCompiler> {
  const groups = ["lm", ...requested];
  const missing = groups.filter((g) => !loadedGroups.has(g));
  if (compiler && missing.length === 0) return compiler;
  const want = new Set([...loadedGroups, ...groups]);
  post({
    type: "status",
    status: missing.includes("cjk")
      ? "正在加载中文字体（约 19 MB，仅首次）…"
      : compiler
        ? "正在加载字体…"
        : "正在加载 Typst 编译器…",
  });
  const fonts = await Promise.all(fontFiles([...want]).map(fetchFont));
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
  loadedGroups = want;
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
  const c = await ensureCompiler(job.fontGroups ?? (job.needsCJK ? ["cjk"] : []));
  syncFiles(c, job);
  const format = job.format === "pdf" ? CompileFormatEnum.pdf : CompileFormatEnum.vector;
  const res = await c.compile({
    mainFilePath: "/template/main.typ",
    format,
    diagnostics: "full",
    inputs: { cjk: loadedGroups.has("cjk") ? "1" : "0" },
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
        await ensureCompiler(msg.groups ?? []);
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

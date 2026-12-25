import { useEffect, useRef, useState } from "react";
import type { ContestDoc } from "../types.ts";
import { getCompiler, type CompileOutcome } from "../compiler/client.ts";
import type { BuildScope } from "../build.ts";
import type { Diagnostic } from "../compiler/protocol.ts";
import { pageElement, splitSvg, type SplitSvg } from "../compiler/svg.ts";

interface Props {
  doc: ContestDoc;
  /** Index of the problem being edited, or null (settings / images tab). */
  focus: number | null;
}

export type PreviewMode = "auto" | "all" | "current";
/** In "auto" mode, problem sets larger than this preview one problem at a time. */
const AUTO_LIMIT = 8;
/** Up to this many pages are all kept in the DOM; beyond, only those near the viewport. */
const LAZY_PAGES = 8;

function previewScope(doc: ContestDoc, mode: PreviewMode, focus: number | null): BuildScope | null {
  const partial = mode === "current" || (mode === "auto" && doc.problems.length > AUTO_LIMIT);
  if (!partial) return null;
  if (focus !== null && focus < doc.problems.length) return { only: [focus], frontPages: false };
  return { only: doc.problems.length ? [0] : [], frontPages: true };
}

export default function Preview({ doc, focus }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState(getCompiler().status);
  const [compiling, setCompiling] = useState(false);
  const [result, setResult] = useState<CompileOutcome | null>(null);
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem("icpc-zoom")) || 100);
  const [pages, setPages] = useState(0);
  const [mode, setMode] = useState<PreviewMode>(
    () => (localStorage.getItem("icpc-preview-mode") as PreviewMode | null) ?? "auto",
  );
  const scope = previewScope(doc, mode, focus);
  const scopeKey = JSON.stringify(scope);
  const latest = useRef({ doc, scope, scopeKey });
  const shownKey = useRef<string | null>(null);
  const observer = useRef<IntersectionObserver | null>(null);
  const mounted = useRef(new Set<number>());

  useEffect(() => () => observer.current?.disconnect(), []);

  /** Puts the pages in the DOM; with many pages only those near the viewport. */
  const show = (split: SplitSvg) => {
    const h = host.current;
    if (!h) return;
    observer.current?.disconnect();
    const before = mounted.current;
    mounted.current = new Set();
    const shells = split.pages.map((pg, i) => {
      const d = document.createElement("div");
      d.className = "preview-page";
      d.style.aspectRatio = `${pg.width} / ${pg.height}`;
      d.dataset.index = String(i);
      return d;
    });
    const mount = (i: number) => {
      if (mounted.current.has(i)) return;
      const el = pageElement(split.pages[i].html);
      if (el) shells[i].replaceChildren(el);
      mounted.current.add(i);
    };
    const unmount = (i: number) => {
      shells[i].replaceChildren();
      mounted.current.delete(i);
    };
    h.replaceChildren(split.defs, ...shells);
    if (shells.length <= LAZY_PAGES) {
      shells.forEach((_, i) => mount(i));
      return;
    }
    // Mount what was visible before right away (no flicker), the rest on demand.
    for (const i of before) if (i < shells.length) mount(i);
    if (!before.size) [0, 1].forEach((i) => i < shells.length && mount(i));
    observer.current = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = Number((e.target as HTMLElement).dataset.index);
          if (e.isIntersecting) mount(i);
          else unmount(i);
        }
      },
      { root: scroller.current, rootMargin: "1500px 0px" },
    );
    shells.forEach((s) => observer.current!.observe(s));
  };
  const running = useRef(false);
  const dirty = useRef(false);

  useEffect(() => getCompiler().onStatus(setStatus), []);
  useEffect(() => localStorage.setItem("icpc-zoom", String(zoom)), [zoom]);
  useEffect(() => localStorage.setItem("icpc-preview-mode", mode), [mode]);

  // Debounced compilation; at most one job in flight, always ends with the latest doc.
  useEffect(() => {
    latest.current = { doc, scope, scopeKey };
    const run = async () => {
      if (running.current) {
        dirty.current = true;
        return;
      }
      running.current = true;
      setCompiling(true);
      try {
        const c = getCompiler();
        await c.ready;
        do {
          dirty.current = false;
          const job = latest.current;
          const out = await c.compile(job.doc, "svg", job.scope ?? {});
          // Keep the (possibly many MB) SVG text out of React state.
          setResult({ ...out, svg: undefined });
          if (out.ok && out.svg && host.current) {
            const split = splitSvg(out.svg);
            if (split) {
              show(split);
              setPages(split.pages.length);
              // Jump to the top when switching to another problem.
              if (shownKey.current !== job.scopeKey && scroller.current) scroller.current.scrollTop = 0;
              shownKey.current = job.scopeKey;
            }
          }
        } while (dirty.current);
      } catch (e) {
        setResult({
          ok: false,
          diagnostics: [{ severity: "error", message: String((e as Error).message ?? e), path: "", range: "" }],
          warnings: [],
          ms: 0,
        });
      } finally {
        running.current = false;
        setCompiling(false);
      }
    };
    const t = setTimeout(run, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, scopeKey]);

  const errors = result?.diagnostics.filter((d) => d.severity === "error") ?? [];
  const warns: (Diagnostic | string)[] = [
    ...(result?.warnings ?? []),
    ...(result?.diagnostics.filter((d) => d.severity !== "error") ?? []),
  ];

  return (
    <div className="preview">
      <div className="preview-bar">
        <span className={"dot " + (status ? "loading" : compiling ? "busy" : errors.length ? "error" : "ok")} />
        <span className="preview-status">
          {status ||
            (compiling
              ? "编译中…"
              : errors.length
                ? `编译失败（${errors.length} 个错误）`
                : result
                  ? `已更新 · ${pages} 页 · ${result.ms} ms`
                  : "等待编译…")}
        </span>
        <span className="spacer" />
        <select
          className="preview-mode"
          value={mode}
          onChange={(e) => setMode(e.target.value as PreviewMode)}
          title={`题目较多时只预览正在编辑的题，编辑更流畅。“自动”：超过 ${AUTO_LIMIT} 题时只预览当前题。下载 PDF 总是生成整本。`}
        >
          <option value="auto">预览：自动</option>
          <option value="all">预览：整本</option>
          <option value="current">预览：仅当前题</option>
        </select>
        <button type="button" onClick={() => setZoom((z) => Math.max(40, z - 10))} title="缩小">
          −
        </button>
        <span className="zoom">{zoom}%</span>
        <button type="button" onClick={() => setZoom((z) => Math.min(250, z + 10))} title="放大">
          +
        </button>
        <button type="button" onClick={() => setZoom(100)} title="适应宽度">
          适应
        </button>
      </div>
      {(errors.length > 0 || warns.length > 0) && (
        <div className="diagnostics">
          {errors.map((d, i) => (
            <div key={"e" + i} className="diag error">
              <b>错误</b> {describePath(d.path)} {d.message}
            </div>
          ))}
          {warns.slice(0, 8).map((d, i) => (
            <div key={"w" + i} className="diag warn">
              <b>提示</b> {typeof d === "string" ? d : `${describePath(d.path)} ${d.message}`}
            </div>
          ))}
        </div>
      )}
      {scope && (
        <div className="preview-note">
          {focus !== null
            ? "只预览当前题（页码以下载的整本 PDF 为准）"
            : "只预览封面、说明页和第一题"}
          {" · "}
          <button type="button" className="linklike" onClick={() => setMode("all")}>
            预览整本
          </button>
        </div>
      )}
      <div className="preview-scroll" ref={scroller}>
        <div className="preview-pages" ref={host} style={{ width: `${zoom}%` }} />
        {!result && <div className="preview-empty">{status || "正在准备预览…"}</div>}
      </div>
    </div>
  );
}

/** Map generated file paths back to something meaningful for the user. */
function describePath(path: string): string {
  const m = /^\/p\/(\d+)\/(\w+)/.exec(path);
  if (m) {
    const field: Record<string, string> = {
      legend: "题目描述",
      input: "输入",
      output: "输出",
      interaction: "交互",
      notes: "提示",
    };
    const f = field[m[2]] ?? (m[2].startsWith("sample") ? "样例解释" : m[2]);
    return `[第 ${Number(m[1]) + 1} 题 · ${f}]`;
  }
  if (path.startsWith("/front")) return "[说明页]";
  if (path.startsWith("/template")) return "[模板]";
  return path ? `[${path}]` : "";
}

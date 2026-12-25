import { useEffect, useRef, useState } from "react";
import type { ContestDoc } from "../types.ts";
import { getCompiler, type CompileOutcome } from "../compiler/client.ts";
import type { Diagnostic } from "../compiler/protocol.ts";
import { layoutSvg } from "../compiler/svg.ts";

interface Props {
  doc: ContestDoc;
}

export default function Preview({ doc }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState(getCompiler().status);
  const [compiling, setCompiling] = useState(false);
  const [result, setResult] = useState<CompileOutcome | null>(null);
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem("icpc-zoom")) || 100);
  const [pages, setPages] = useState(0);
  const latest = useRef(doc);
  const running = useRef(false);
  const dirty = useRef(false);

  useEffect(() => getCompiler().onStatus(setStatus), []);
  useEffect(() => localStorage.setItem("icpc-zoom", String(zoom)), [zoom]);

  // Debounced compilation; at most one job in flight, always ends with the latest doc.
  useEffect(() => {
    latest.current = doc;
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
          const out = await c.compile(latest.current, "svg");
          setResult(out);
          if (out.ok && out.svg && host.current) {
            const svg = layoutSvg(out.svg);
            if (svg) {
              host.current.replaceChildren(svg);
              setPages(Number(svg.getAttribute("data-pages")) || 0);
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
  }, [doc]);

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

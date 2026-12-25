import { useCallback, useEffect, useRef, useState } from "react";
import type { ContestDoc, ContestSettings, ImageAsset, Problem } from "./types.ts";
import { newContest, newProblem, normalizeContest, problemLetter, uid } from "./types.ts";
import { exampleContest } from "./examples.ts";
import { downloadBlob, lastDocId, loadDoc, safeFilename, saveDoc } from "./storage.ts";
import { getCompiler, prepare } from "./compiler/client.ts";
import { makeZip } from "./zip.ts";
import SettingsEditor from "./components/SettingsEditor.tsx";
import ProblemEditor from "./components/ProblemEditor.tsx";
import ImagesEditor from "./components/ImagesEditor.tsx";
import Preview from "./components/Preview.tsx";
import { DocsDialog, HelpDialog } from "./components/Dialogs.tsx";
import icpcTyp from "./typst/icpc.typ?raw";
import mdTyp from "./typst/md.typ?raw";
import mainTyp from "./typst/main.typ?raw";

type Tab = { kind: "settings" } | { kind: "images" } | { kind: "problem"; id: string };

const REPO_URL = "https://github.com/MatchaParfait222/icpc-statement-generator";

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

function uniqueName(name: string, taken: Set<string>): string {
  const clean = name.replace(/[\s()[\]<>"']+/g, "_") || "image.png";
  if (!taken.has(clean)) return clean;
  const dot = clean.lastIndexOf(".");
  const stem = dot > 0 ? clean.slice(0, dot) : clean;
  const ext = dot > 0 ? clean.slice(dot) : "";
  for (let i = 2; ; i++) if (!taken.has(`${stem}-${i}${ext}`)) return `${stem}-${i}${ext}`;
}

export default function App() {
  const [doc, setDoc] = useState<ContestDoc | null>(null);
  const [tab, setTab] = useState<Tab>({ kind: "settings" });
  const [dialog, setDialog] = useState<"docs" | "help" | null>(null);
  const [busy, setBusy] = useState("");
  const [split, setSplit] = useState(() => Number(localStorage.getItem("icpc-split")) || 50);
  const fileInput = useRef<HTMLInputElement>(null);
  const docRef = useRef<ContestDoc | null>(null);
  docRef.current = doc;

  // Start the compiler as early as possible.
  useEffect(() => {
    getCompiler();
  }, []);

  // Load last document (or the example on first visit).
  useEffect(() => {
    void (async () => {
      const id = await lastDocId();
      const d = (id && (await loadDoc(id))) || exampleContest();
      setDoc(d);
      setTab(d.problems[0] ? { kind: "problem", id: d.problems[0].id } : { kind: "settings" });
    })();
  }, []);

  // Autosave.
  useEffect(() => {
    if (!doc) return;
    const t = setTimeout(() => void saveDoc(doc), 500);
    return () => clearTimeout(t);
  }, [doc]);

  useEffect(() => localStorage.setItem("icpc-split", String(split)), [split]);

  const update = useCallback((fn: (d: ContestDoc) => ContestDoc) => setDoc((d) => (d ? fn(d) : d)), []);

  const setSettings = useCallback(
    (patch: Partial<ContestSettings>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
    [update],
  );
  const setProblem = useCallback(
    (id: string, patch: Partial<Problem>) =>
      update((d) => ({ ...d, problems: d.problems.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
    [update],
  );

  const addImages = useCallback(
    async (files: File[]): Promise<string[]> => {
      const taken = new Set((docRef.current?.images ?? []).map((i) => i.name));
      const added: ImageAsset[] = [];
      for (const f of files) {
        const ext = f.type === "image/svg+xml" ? ".svg" : f.type === "image/jpeg" ? ".jpg" : "." + (f.type.split("/")[1] || "png");
        const base = f.name && f.name !== "image.png" ? f.name : `image-${Date.now().toString(36)}${ext}`;
        const name = uniqueName(base, taken);
        taken.add(name);
        added.push({ id: uid(), name, mime: f.type || "image/png", data: await readAsBase64(f) });
      }
      update((d) => ({ ...d, images: [...d.images, ...added] }));
      return added.map((a) => a.name);
    },
    [update],
  );
  const onImage = useCallback(async (f: File) => (await addImages([f]))[0], [addImages]);

  const switchTo = (d: ContestDoc) => {
    if (docRef.current) void saveDoc(docRef.current);
    setDoc(d);
    setTab(d.problems[0] ? { kind: "problem", id: d.problems[0].id } : { kind: "settings" });
  };

  const exportJson = () => {
    if (!doc) return;
    downloadBlob(JSON.stringify(doc, null, 2), safeFilename(doc.settings.title) + ".icpc.json", "application/json");
  };

  const importJson = async (file: File) => {
    try {
      const d = normalizeContest(JSON.parse(await file.text()));
      d.id = uid(); // never overwrite an existing document
      switchTo(d);
    } catch (e) {
      alert("导入失败：" + (e as Error).message);
    }
  };

  const downloadPdf = async () => {
    if (!doc) return;
    setBusy("正在生成 PDF…");
    try {
      const c = getCompiler();
      await c.ready;
      const out = await c.compile(doc, "pdf");
      if (!out.ok || !out.pdf) {
        alert("PDF 生成失败：\n" + out.diagnostics.map((d) => d.message).join("\n"));
        return;
      }
      downloadBlob(out.pdf as Uint8Array<ArrayBuffer>, safeFilename(doc.settings.title) + ".pdf", "application/pdf");
    } finally {
      setBusy("");
    }
  };

  const exportTypst = async () => {
    if (!doc) return;
    setBusy("正在打包 Typst 项目…");
    try {
      const { built, binaries } = prepare(doc);
      const files: Record<string, Uint8Array | string> = {
        "template/icpc.typ": icpcTyp,
        "template/md.typ": mdTyp,
        "template/main.typ": mainTyp,
      };
      for (const [p, s] of Object.entries(built.sources)) files[p.slice(1)] = s;
      for (const [p, b] of Object.entries(binaries)) files[decodeURIComponent(p.slice(1))] = b;
      // Image paths in the sources are URI-encoded; keep both spellings available.
      for (const [p, b] of Object.entries(binaries)) files[p.slice(1)] = b;
      const fontList = [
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
        ...(built.needsCJK
          ? [
              "cjk/ICPCSerifSC-Regular.otf",
              "cjk/ICPCSerifSC-Bold.otf",
              "cjk/ICPCSansSC-Regular.otf",
              "cjk/ICPCSansSC-Bold.otf",
              "cjk/ICPCKaiSC-Regular.ttf",
            ]
          : []),
      ];
      const base = new URL(import.meta.env.BASE_URL, document.baseURI).href;
      await Promise.all(
        fontList.map(async (f) => {
          const r = await fetch(base + "fonts/" + f);
          if (r.ok) files["fonts/" + f.replace(/^cjk\//, "")] = new Uint8Array(await r.arrayBuffer());
        }),
      );
      files["README.txt"] =
        "Generated by ICPC Statement Generator\n" +
        REPO_URL +
        "\n\nCompile with Typst (>= 0.13):\n" +
        `  typst compile --root . --font-path fonts --input cjk=${built.needsCJK ? 1 : 0} template/main.typ problems.pdf\n`;
      downloadBlob(makeZip(files) as Uint8Array<ArrayBuffer>, safeFilename(doc.settings.title) + "-typst.zip", "application/zip");
    } finally {
      setBusy("");
    }
  };

  // Drag the divider between editor and preview.
  const startDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    const main = (e.currentTarget as HTMLElement).parentElement!;
    const rect = main.getBoundingClientRect();
    const nav = main.querySelector(".nav") as HTMLElement | null;
    const left = rect.left + (nav?.offsetWidth ?? 0);
    const width = rect.width - (nav?.offsetWidth ?? 0);
    const move = (ev: MouseEvent) => setSplit(Math.min(80, Math.max(20, ((ev.clientX - left) / width) * 100)));
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      document.body.classList.remove("dragging");
    };
    document.body.classList.add("dragging");
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };

  if (!doc) return <div className="loading-screen">加载中…</div>;

  const problemIndex = tab.kind === "problem" ? doc.problems.findIndex((p) => p.id === tab.id) : -1;
  const problem = problemIndex >= 0 ? doc.problems[problemIndex] : null;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src="./favicon.svg" alt="" />
          <span>ICPC Statement Generator</span>
        </div>
        <nav className="actions">
          <button
            type="button"
            onClick={() => {
              if (confirm("新建一个空白比赛？当前文档已自动保存，可在“我的文档”中找回。")) switchTo(newContest());
            }}
          >
            新建
          </button>
          <button type="button" onClick={() => setDialog("docs")}>
            我的文档
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm("打开示例比赛？当前文档已自动保存。")) switchTo(exampleContest());
            }}
          >
            示例
          </button>
          <span className="sep" />
          <button type="button" onClick={() => fileInput.current?.click()}>
            导入 JSON
          </button>
          <button type="button" onClick={exportJson}>
            导出 JSON
          </button>
          <button type="button" onClick={() => void exportTypst()} disabled={!!busy}>
            导出 Typst 项目
          </button>
          <button type="button" className="primary" onClick={() => void downloadPdf()} disabled={!!busy}>
            {busy || "下载 PDF"}
          </button>
          <span className="sep" />
          <button type="button" onClick={() => setDialog("help")}>
            帮助
          </button>
          <a className="button" href={REPO_URL} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </nav>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importJson(f);
            e.target.value = "";
          }}
        />
      </header>

      <main className="main">
        <aside className="nav">
          <button
            type="button"
            className={"nav-item" + (tab.kind === "settings" ? " active" : "")}
            onClick={() => setTab({ kind: "settings" })}
          >
            ⚙ 比赛设置
          </button>
          <div className="nav-title">题目</div>
          {doc.problems.map((p, i) => (
            <button
              type="button"
              key={p.id}
              className={"nav-item" + (tab.kind === "problem" && tab.id === p.id ? " active" : "")}
              onClick={() => setTab({ kind: "problem", id: p.id })}
            >
              <span className="letter">{p.letter.trim() || problemLetter(i)}</span>
              <span className="nav-text">{p.title || "（无标题）"}</span>
            </button>
          ))}
          <button
            type="button"
            className="nav-item add"
            onClick={() => {
              const p = newProblem();
              update((d) => ({ ...d, problems: [...d.problems, p] }));
              setTab({ kind: "problem", id: p.id });
            }}
          >
            + 添加题目
          </button>
          <div className="nav-title">资源</div>
          <button
            type="button"
            className={"nav-item" + (tab.kind === "images" ? " active" : "")}
            onClick={() => setTab({ kind: "images" })}
          >
            🖼 图片 <span className="count">{doc.images.length}</span>
          </button>
        </aside>

        <section className="editor" style={{ flexBasis: `${split}%` }}>
          {tab.kind === "settings" && <SettingsEditor doc={doc} onChange={setSettings} onImage={onImage} />}
          {tab.kind === "images" && (
            <ImagesEditor
              doc={doc}
              onUpload={async (files) => void (await addImages(files))}
              onRename={(id, name) =>
                update((d) => ({ ...d, images: d.images.map((i) => (i.id === id ? { ...i, name } : i)) }))
              }
              onDelete={(id) => update((d) => ({ ...d, images: d.images.filter((i) => i.id !== id) }))}
            />
          )}
          {problem && (
            <ProblemEditor
              key={problem.id}
              doc={doc}
              problem={problem}
              index={problemIndex}
              onImage={onImage}
              onChange={(patch) => setProblem(problem.id, patch)}
              onMove={(delta) =>
                update((d) => {
                  const arr = [...d.problems];
                  const j = problemIndex + delta;
                  if (j < 0 || j >= arr.length) return d;
                  [arr[problemIndex], arr[j]] = [arr[j], arr[problemIndex]];
                  return { ...d, problems: arr };
                })
              }
              onDuplicate={() => {
                const copy: Problem = {
                  ...structuredClone(problem),
                  id: uid(),
                  letter: "",
                  title: problem.title + " (copy)",
                };
                copy.samples = copy.samples.map((s) => ({ ...s, id: uid() }));
                update((d) => {
                  const arr = [...d.problems];
                  arr.splice(problemIndex + 1, 0, copy);
                  return { ...d, problems: arr };
                });
                setTab({ kind: "problem", id: copy.id });
              }}
              onDelete={() => {
                const rest = doc.problems.filter((p) => p.id !== problem.id);
                update((d) => ({ ...d, problems: d.problems.filter((p) => p.id !== problem.id) }));
                const next = rest[Math.min(problemIndex, rest.length - 1)];
                setTab(next ? { kind: "problem", id: next.id } : { kind: "settings" });
              }}
            />
          )}
          {tab.kind === "problem" && !problem && <p className="muted">题目不存在。</p>}
        </section>

        <div className="divider" onMouseDown={startDrag} title="拖动调整宽度" />

        <section className="preview-pane" style={{ flexBasis: `${100 - split}%` }}>
          <Preview doc={doc} focus={problemIndex >= 0 ? problemIndex : null} />
        </section>
      </main>

      {dialog === "docs" && (
        <DocsDialog
          currentId={doc.id}
          onClose={() => setDialog(null)}
          onOpen={async (id) => {
            const d = await loadDoc(id);
            if (d) switchTo(d);
            setDialog(null);
          }}
        />
      )}
      {dialog === "help" && <HelpDialog onClose={() => setDialog(null)} />}
    </div>
  );
}

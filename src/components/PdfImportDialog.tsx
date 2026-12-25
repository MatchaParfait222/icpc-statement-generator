import { useEffect, useMemo, useState } from "react";
import { Modal } from "./Dialogs.tsx";
import type { ContestSettings } from "../types.ts";
import type { PdfImportResult } from "../pdfimport/index.ts";

export interface PdfImportChoice {
  settings: Partial<ContestSettings>;
  headerImage: File | null;
  /** Replace the problems by empty ones with these letters / titles. */
  problems: { letter: string; title: string }[] | null;
}

interface Props {
  file: File;
  onApply: (choice: PdfImportChoice) => void;
  onClose: () => void;
}

export default function PdfImportDialog({ file, onApply, onClose }: Props) {
  const [progress, setProgress] = useState("正在加载 PDF 解析器…");
  const [result, setResult] = useState<PdfImportResult | null>(null);
  const [error, setError] = useState("");
  const [useBasics, setUseBasics] = useState(true);
  const [useTexts, setUseTexts] = useState(true);
  const [useHeaderImage, setUseHeaderImage] = useState(true);
  const [useProblems, setUseProblems] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const { importPdf } = await import("../pdfimport/index.ts");
        const r = await importPdf(file, (m) => alive && setProgress(m));
        if (alive) setResult(r);
      } catch (e) {
        if (alive) setError(String((e as Error)?.message ?? e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [file]);

  const headerUrl = useMemo(() => (result?.headerImage ? URL.createObjectURL(result.headerImage) : ""), [result]);
  useEffect(() => () => void (headerUrl && URL.revokeObjectURL(headerUrl)), [headerUrl]);

  const apply = () => {
    if (!result) return;
    const s = result.settings;
    const settings: Partial<ContestSettings> = { style: "custom", layout: result.layout };
    if (useBasics) {
      for (const k of ["lang", "paper", "fontSize", "oddPageStart", "showMemoryLimit", "showIOFiles"] as const) {
        if (s[k] !== undefined) (settings as Record<string, unknown>)[k] = s[k];
      }
    }
    if (useTexts) {
      if (s.title) settings.title = s.title;
      if (s.headerText) settings.headerText = s.headerText;
    }
    const withImage = useHeaderImage && !!result.headerImage;
    if (!withImage && result.headerCrop) settings.headerImage = "";
    onApply({
      settings,
      headerImage: withImage ? new File([result.headerImage!], "header-from-pdf.png", { type: "image/png" }) : null,
      problems: useProblems && result.problems.length ? result.problems : null,
    });
  };

  return (
    <Modal title="从 PDF 导入版式" onClose={onClose}>
      <p className="muted">
        {file.name}
        {result ? ` · ${result.numPages} 页` : ""} · PDF 只在你的浏览器里读取，不会上传。
      </p>
      {error && <div className="diag error">读取失败：{error}</div>}
      {!result && !error && <p>{progress}</p>}
      {result && (
        <>
          {result.confidence === "low" && (
            <div className="diag warn">没有认出题目标题，这可能不是 ICPC 风格的题面；结果仅供参考。</div>
          )}
          <h3>识别结果</h3>
          <ul className="import-report">
            {result.report.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
          {headerUrl && (
            <div className="import-header">
              <img src={headerUrl} alt="从 PDF 截取的页眉" />
            </div>
          )}
          <h3>应用哪些内容</h3>
          <div className="checks column">
            <label className="check">
              <input type="checkbox" checked disabled />
              <span>版式：字体、边距、标题样式、字号、样例样式、页眉页脚、标签文字</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={useBasics} onChange={(e) => setUseBasics(e.target.checked)} />
              <span>纸张、正文字号、语言、每题从奇数页开始、是否显示空间限制</span>
            </label>
            {(result.settings.title || result.settings.headerText) && (
              <label className="check">
                <input type="checkbox" checked={useTexts} onChange={(e) => setUseTexts(e.target.checked)} />
                <span>
                  文字：
                  {[result.settings.title && `比赛名称“${result.settings.title}”`, result.settings.headerText && "页眉文字"]
                    .filter(Boolean)
                    .join("、")}
                </span>
              </label>
            )}
            {result.headerImage && (
              <label className="check">
                <input type="checkbox" checked={useHeaderImage} onChange={(e) => setUseHeaderImage(e.target.checked)} />
                <span>把上面截取的页眉图片设为页眉（加入“图片”页）</span>
              </label>
            )}
            {result.problems.length > 0 && (
              <label className="check">
                <input type="checkbox" checked={useProblems} onChange={(e) => setUseProblems(e.target.checked)} />
                <span>
                  用 PDF 中的 {result.problems.length} 道题（题号和标题）<b>替换</b>现有题目，题面内容留空
                </span>
              </label>
            )}
          </div>
          <p className="muted">应用后版式变为“自定义”，可在“版式细节”里逐项微调；随时可以点回预设。</p>
          <div className="modal-actions">
            <button type="button" onClick={onClose}>
              取消
            </button>
            <button type="button" className="primary" onClick={apply}>
              应用
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

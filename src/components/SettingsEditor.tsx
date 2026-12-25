import { useRef, useState } from "react";
import { BLANK_EN, BLANK_ZH, PRESETS, type ContestDoc, type ContestSettings, type LabelKey, type LayoutSpec } from "../types.ts";
import MarkdownField from "./MarkdownField.tsx";
import PdfImportDialog, { type PdfImportChoice } from "./PdfImportDialog.tsx";

interface Props {
  doc: ContestDoc;
  onChange: (patch: Partial<ContestSettings>) => void;
  onImage: (file: File) => Promise<string>;
  onReplaceProblems: (ps: { letter: string; title: string }[]) => void;
}

const LABEL_FIELDS: [LabelKey, string, string][] = [
  ["problem", "Problem", "题目"],
  ["problems", "Problems", "题目列表"],
  ["input", "Input", "输入格式"],
  ["output", "Output", "输出格式"],
  ["interaction", "Interaction", "交互格式"],
  ["note", "Note", "提示"],
  ["sampleInput", "Sample Input", "样例输入"],
  ["sampleOutput", "Sample Output", "样例输出"],
  ["sampleInteraction", "Sample Interaction", "样例交互"],
  ["example", "Example", "样例"],
  ["examples", "Examples", "样例"],
  ["timeLimit", "Time limit", "时间限制"],
  ["memoryLimit", "Memory limit", "空间限制"],
  ["inputFile", "Input file", "输入文件"],
  ["outputFile", "Output file", "输出文件"],
];

export default function SettingsEditor({ doc, onChange, onImage, onReplaceProblems }: Props) {
  const s = doc.settings;
  const L = s.layout;
  const pdfInput = useRef<HTMLInputElement>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const setLayout = (patch: Partial<LayoutSpec>) => onChange({ style: "custom", layout: { ...L, ...patch } });
  const pickPreset = (key: keyof typeof PRESETS) =>
    onChange({ style: key, layout: structuredClone(PRESETS[key].layout), fontSize: PRESETS[key].fontSize });
  const applyPdf = async (c: PdfImportChoice) => {
    const patch = { ...c.settings };
    if (c.headerImage) patch.headerImage = await onImage(c.headerImage);
    onChange(patch);
    if (c.problems) onReplaceProblems(c.problems);
    setPdfFile(null);
  };
  const num = (key: keyof LayoutSpec, label: string, min: number, max: number, step: number) => (
    <label className="field narrow">
      <span className="field-label">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={L[key] as number}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v) && e.target.value !== "") setLayout({ [key]: v } as Partial<LayoutSpec>);
        }}
      />
    </label>
  );
  const sel = <K extends keyof LayoutSpec>(key: K, label: string, options: [LayoutSpec[K] & string, string][]) => (
    <label className="field">
      <span className="field-label">{label}</span>
      <select value={L[key] as string} onChange={(e) => setLayout({ [key]: e.target.value } as Partial<LayoutSpec>)}>
        {options.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
  const flag = (key: keyof LayoutSpec, label: string) => (
    <label className="check">
      <input type="checkbox" checked={L[key] as boolean} onChange={(e) => setLayout({ [key]: e.target.checked } as Partial<LayoutSpec>)} />
      <span>{label}</span>
    </label>
  );
  const text = (key: keyof ContestSettings, label: string, placeholder = "") => (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        type="text"
        value={s[key] as string}
        placeholder={placeholder}
        onChange={(e) => onChange({ [key]: e.target.value } as Partial<ContestSettings>)}
      />
    </label>
  );
  const check = (key: keyof ContestSettings, label: string, hint?: string) => (
    <label className="check">
      <input
        type="checkbox"
        checked={s[key] as boolean}
        onChange={(e) => onChange({ [key]: e.target.checked } as Partial<ContestSettings>)}
      />
      <span>{label}</span>
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );

  return (
    <div className="editor-form">
      <h2>比赛设置</h2>

      <section className="card">
        <h3>版式</h3>
        <div className="style-picker">
          {(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((key) => (
            <button
              key={key}
              type="button"
              className={"style-option" + (s.style === key ? " active" : "")}
              onClick={() => pickPreset(key)}
            >
              <b>{PRESETS[key].name}</b>
              <span>{PRESETS[key].desc}</span>
            </button>
          ))}
          <button
            type="button"
            className={"style-option import" + (s.style === "custom" ? " active" : "")}
            onClick={() => pdfInput.current?.click()}
          >
            <b>{s.style === "custom" ? "自定义 · 从 PDF 导入…" : "从 PDF 导入…"}</b>
            <span>上传一份现有的题面 PDF（任何比赛），自动识别字体、边距、标题样式、样例、页眉页脚，套用到你的题目上。</span>
          </button>
        </div>
        <input
          ref={pdfInput}
          type="file"
          accept=".pdf,application/pdf"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setPdfFile(f);
            e.target.value = "";
          }}
        />
        {pdfFile && <PdfImportDialog file={pdfFile} onApply={(c) => void applyPdf(c)} onClose={() => setPdfFile(null)} />}
        <div className="row">
          <label className="field">
            <span className="field-label">题面语言（标签文字）</span>
            <select value={s.lang} onChange={(e) => onChange({ lang: e.target.value as ContestSettings["lang"] })}>
              <option value="en">English（Input / Output / Note）</option>
              <option value="zh">中文（输入格式 / 输出格式 / 提示）</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">纸张</span>
            <select value={s.paper} onChange={(e) => onChange({ paper: e.target.value as ContestSettings["paper"] })}>
              <option value="a4">A4</option>
              <option value="us-letter">US Letter</option>
            </select>
          </label>
          <label className="field narrow">
            <span className="field-label">正文字号 (pt)</span>
            <input
              type="number"
              min={8}
              max={14}
              step={0.5}
              value={s.fontSize}
              onChange={(e) => onChange({ fontSize: Number(e.target.value) })}
            />
          </label>
        </div>
        <div className="checks">
          {check("showMemoryLimit", "显示空间限制")}
          {check("showIOFiles", "显示输入/输出文件", "如 standard input")}
          {check("oddPageStart", "每题从奇数页开始", "双面打印用")}
          {s.oddPageStart && (
            <label className="check">
              <input
                type="checkbox"
                checked={L.blankPageText !== ""}
                onChange={(e) => setLayout({ blankPageText: e.target.checked ? BLANK_EN : "" })}
              />
              <span>
                补出的空白页印“
                {L.blankPageText === BLANK_EN || !L.blankPageText ? (s.lang === "zh" ? BLANK_ZH : BLANK_EN) : L.blankPageText}”
              </span>
              <span className="field-hint">文字可在“版式细节”里改</span>
            </label>
          )}
        </div>
        <details className="layout-details">
          <summary>版式细节（逐项调整；改动后变为“自定义”）</summary>
          <div className="row">
            {sel("fontSet", "西文字体", [
              ["lm", "Latin Modern（TeX 默认）"],
              ["times", "Times / Helvetica / Courier"],
            ])}
            {sel("headingFont", "标题字体", [
              ["sans", "无衬线"],
              ["serif", "衬线"],
            ])}
            {sel("titleLayout", "题目标题样式", [
              ["inline", "A　标题 …… 时限在右"],
              ["centered", "居中：Problem A / 标题 / 时限"],
              ["olymp", "Problem A. 标题 + 时限表"],
            ])}
          </div>
          <div className="row">
            {num("titleSize", "标题字号 (pt)", 8, 40, 0.5)}
            {num("sectionSize", "小标题字号 (pt)", 7, 30, 0.5)}
            <div className="checks inline">{flag("titleBold", "标题加粗")}</div>
          </div>
          <div className="row">
            {num("marginX", "左右边距 (cm)", 0.5, 6, 0.05)}
            {num("marginTop", "上边距 (cm)", 0.5, 6, 0.05)}
            {num("marginBottom", "下边距 (cm)", 0.5, 6, 0.05)}
          </div>
          <div className="row">
            {sel("sampleStyle", "样例", [
              ["boxes", "每组样例一个框（Sample Input 1 | Sample Output 1）"],
              ["table", "一张表（standard input | standard output）"],
            ])}
          </div>
          <div className="row">
            {sel("headerStyle", "页眉", [
              ["center", "居中（文字或图片）"],
              ["split", "比赛名称在左，日期地点在右"],
              ["none", "无"],
            ])}
            <div className="checks inline">{flag("headerRule", "页眉下加横线")}</div>
          </div>
          <div className="row">
            {sel("footerStyle", "页脚", [
              ["alternate", "文字与页码奇偶页交替"],
              ["outer", "文字在左，页码在右"],
              ["page-of", "Page N of M（居中）"],
              ["center", "页码居中"],
            ])}
            <div className="checks inline">{flag("footerItalic", "页脚文字斜体")}</div>
          </div>
          <label className="field">
            <span className="field-label">页脚文字（{"{problem}"} {"{letter}"} {"{title}"} 会被替换；留空则只有页码）</span>
            <input type="text" value={L.footerText} onChange={(e) => setLayout({ footerText: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">
              空白页文字（每题从奇数页开始时补的空白页上印的字；默认的英文句子在中文题面里自动印成“{BLANK_ZH}”）
            </span>
            <input
              type="text"
              value={L.blankPageText}
              placeholder="留空则空白页不印字，如 This page is intentionally left blank."
              onChange={(e) => setLayout({ blankPageText: e.target.value })}
            />
          </label>
          <div className="field">
            <span className="field-label">标签文字（留空 = 默认）</span>
            <div className="label-grid">
              {LABEL_FIELDS.map(([k, en, zh]) => (
                <input
                  key={k}
                  type="text"
                  value={L.labels[k] ?? ""}
                  placeholder={s.lang === "zh" ? zh : en}
                  title={k}
                  onChange={(e) => {
                    const labels = { ...L.labels, [k]: e.target.value };
                    if (!e.target.value) delete labels[k];
                    setLayout({ labels });
                  }}
                />
              ))}
            </div>
          </div>
        </details>
      </section>

      <section className="card">
        <h3>比赛信息</h3>
        {text("title", "比赛名称", "The 2026 ICPC Asia ... Regional Contest")}
        {text("subtitle", "副标题（封面，斜体）", "Hosted by ...")}
        <div className="row">
          {text("date", "日期", "December 25, 2026")}
          {text("location", "地点", "City")}
        </div>
        {text("headerText", "页眉文字（留空则用比赛名称）")}
        <label className="field">
          <span className="field-label">页眉图片（可选，替代页眉文字）</span>
          <select value={s.headerImage} onChange={(e) => onChange({ headerImage: e.target.value })}>
            <option value="">（无）</option>
            {doc.images.map((img) => (
              <option key={img.id} value={img.name}>
                {img.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="card">
        <h3>封面</h3>
        <div className="checks">
          {check("cover", "生成封面")}
          {check("coverProblemList", "封面显示题目列表")}
        </div>
        {s.cover && (
          <>
            <div className="field">
              <span className="field-label">封面图片（校徽、赞助商 Logo 等，按顺序横排）</span>
              {doc.images.length === 0 && <p className="muted">先在“图片”页上传图片。</p>}
              <div className="image-checks">
                {doc.images.map((img) => (
                  <label key={img.id} className="check">
                    <input
                      type="checkbox"
                      checked={s.coverImages.includes(img.name)}
                      onChange={(e) =>
                        onChange({
                          coverImages: e.target.checked
                            ? [...s.coverImages, img.name]
                            : s.coverImages.filter((n) => n !== img.name),
                        })
                      }
                    />
                    <span>{img.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <label className="field narrow">
              <span className="field-label">封面图片高度 (cm)</span>
              <input
                type="number"
                min={0.5}
                max={15}
                step={0.5}
                value={s.coverImageHeight}
                onChange={(e) => onChange({ coverImageHeight: Number(e.target.value) })}
              />
            </label>
          </>
        )}
      </section>

      <section className="card">
        <h3>封面后的说明页（可选）</h3>
        {text("frontMatterTitle", "说明页标题", "Instructions / 注意事项")}
        <MarkdownField
          label="说明页内容（Markdown；留空则不生成）"
          value={s.frontMatter}
          onChange={(v) => onChange({ frontMatter: v })}
          placeholder="比如：版权声明、比赛规则、编译命令……"
          onImage={onImage}
        />
      </section>
    </div>
  );
}

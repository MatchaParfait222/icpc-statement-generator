import type { ContestDoc, ContestSettings } from "../types.ts";
import MarkdownField from "./MarkdownField.tsx";

interface Props {
  doc: ContestDoc;
  onChange: (patch: Partial<ContestSettings>) => void;
  onImage: (file: File) => Promise<string>;
}

export default function SettingsEditor({ doc, onChange, onImage }: Props) {
  const s = doc.settings;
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
          <button
            type="button"
            className={"style-option" + (s.style === "modern" ? " active" : "")}
            onClick={() => onChange({ style: "modern" })}
          >
            <b>Modern</b>
            <span>ICPC 区域赛 / NWERC / BAPC 风格：无衬线大标题，时限在右上角，“Sample Input 1 / Sample Output 1”样例框，奇偶页页脚。</span>
          </button>
          <button
            type="button"
            className={"style-option" + (s.style === "classic" ? " active" : "")}
            onClick={() => onChange({ style: "classic" })}
          >
            <b>Classic</b>
            <span>NEERC / Petrozavodsk（olymp.sty）风格：“Problem A. Title”，输入输出文件与时空限制表，“standard input / standard output”样例表。</span>
          </button>
        </div>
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
        </div>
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

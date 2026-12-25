import type { ContestDoc, Problem, Sample } from "../types.ts";
import { newSample, problemLetter } from "../types.ts";
import MarkdownField from "./MarkdownField.tsx";
import { parseLuogu, type LuoguProblem } from "../luogu.ts";

interface Props {
  doc: ContestDoc;
  problem: Problem;
  index: number;
  onChange: (patch: Partial<Problem>) => void;
  onMove: (delta: number) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onImage: (file: File) => Promise<string>;
  /** Fill this problem from a pasted Luogu statement (others become new problems). */
  onLuogu: (ps: LuoguProblem[]) => void;
}

export default function ProblemEditor({
  doc,
  problem: p,
  index,
  onChange,
  onMove,
  onDelete,
  onDuplicate,
  onImage,
  onLuogu,
}: Props) {
  // Pasting a whole Luogu statement ("复制 Markdown") into any field splits it up.
  const onPasteText = (text: string) => {
    const ps = parseLuogu(text);
    if (!ps) return false;
    const what = ps.length === 1 ? `“${[ps[0].pid, ps[0].title].filter(Boolean).join(" ")}”` : `${ps.length} 道题`;
    const ok = confirm(
      `检测到从洛谷复制的题面 ${what}。\n\n` +
        `确定：自动拆分到本题的标题、题目描述、输入/输出格式、样例和提示（覆盖这些栏目` +
        (ps.length > 1 ? "，其余题目新建在本题后面" : "") +
        `）。\n取消：按普通文本粘贴。`,
    );
    if (ok) onLuogu(ps);
    return ok;
  };
  const zh = doc.settings.lang === "zh";
  const letter = p.letter.trim() || problemLetter(index);
  const setSample = (i: number, patch: Partial<Sample>) =>
    onChange({ samples: p.samples.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const moveSample = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= p.samples.length) return;
    const arr = [...p.samples];
    [arr[i], arr[j]] = [arr[j], arr[i]];
    onChange({ samples: arr });
  };

  return (
    <div className="editor-form">
      <div className="problem-head">
        <h2>
          <span className="letter-badge">{letter}</span>
          {p.title || "（无标题）"}
        </h2>
        <div className="btn-group">
          <button type="button" onClick={() => onMove(-1)} disabled={index === 0} title="上移">
            ↑
          </button>
          <button type="button" onClick={() => onMove(1)} disabled={index === doc.problems.length - 1} title="下移">
            ↓
          </button>
          <button type="button" onClick={onDuplicate}>复制</button>
          <button
            type="button"
            className="danger"
            onClick={() => {
              if (confirm(`删除题目 ${letter}. ${p.title}？`)) onDelete();
            }}
          >
            删除
          </button>
        </div>
      </div>

      <section className="card">
        <h3>基本信息</h3>
        <div className="row">
          <label className="field grow">
            <span className="field-label">标题</span>
            <input type="text" value={p.title} onChange={(e) => onChange({ title: e.target.value })} />
          </label>
          <label className="field narrow">
            <span className="field-label">题号</span>
            <input
              type="text"
              value={p.letter}
              placeholder={problemLetter(index)}
              onChange={(e) => onChange({ letter: e.target.value })}
            />
          </label>
        </div>
        <div className="row">
          <label className="field">
            <span className="field-label">时间限制</span>
            <input
              type="text"
              value={p.timeLimit}
              placeholder="1"
              onChange={(e) => onChange({ timeLimit: e.target.value })}
            />
            <span className="field-hint">纯数字按秒自动格式化（1 → “1s” / “1 second”），也可直接写文字</span>
          </label>
          <label className="field">
            <span className="field-label">空间限制</span>
            <input
              type="text"
              value={p.memoryLimit}
              placeholder="1024"
              onChange={(e) => onChange({ memoryLimit: e.target.value })}
            />
            <span className="field-hint">纯数字按 MB 格式化</span>
          </label>
        </div>
        {doc.settings.showIOFiles && (
          <div className="row">
            <label className="field">
              <span className="field-label">输入文件</span>
              <input
                type="text"
                value={p.inputFile}
                placeholder={zh ? "标准输入" : "standard input"}
                onChange={(e) => onChange({ inputFile: e.target.value })}
              />
            </label>
            <label className="field">
              <span className="field-label">输出文件</span>
              <input
                type="text"
                value={p.outputFile}
                placeholder={zh ? "标准输出" : "standard output"}
                onChange={(e) => onChange({ outputFile: e.target.value })}
              />
            </label>
          </div>
        )}
        <label className="check">
          <input type="checkbox" checked={p.interactive} onChange={(e) => onChange({ interactive: e.target.checked })} />
          <span>交互题</span>
          <span className="field-hint">显示“Interaction”一节，样例改为交互过程</span>
        </label>
      </section>

      <section className="card">
        <h3>题面</h3>
        <MarkdownField
          onPasteText={onPasteText}
          label="题目描述"
          value={p.legend}
          onChange={(v) => onChange({ legend: v })}
          minHeight={160}
          placeholder="支持 Markdown、$\LaTeX$ 公式、表格；可直接粘贴/拖入图片"
          onImage={onImage}
        />
        <MarkdownField
          onPasteText={onPasteText}
          label={zh ? "输入格式" : "Input"}
          value={p.input}
          onChange={(v) => onChange({ input: v })}
          onImage={onImage}
          hint={p.interactive ? "交互题可留空" : undefined}
        />
        <MarkdownField
          onPasteText={onPasteText}
          label={zh ? "输出格式" : "Output"}
          value={p.output}
          onChange={(v) => onChange({ output: v })}
          onImage={onImage}
          hint={p.interactive ? "交互题可留空" : undefined}
        />
        {p.interactive && (
          <MarkdownField
            onPasteText={onPasteText}
            label={zh ? "交互格式" : "Interaction"}
            value={p.interaction}
            onChange={(v) => onChange({ interaction: v })}
            onImage={onImage}
          />
        )}
      </section>

      <section className="card">
        <h3>样例</h3>
        {p.samples.map((s, i) => (
          <div className="sample" key={s.id}>
            <div className="sample-head">
              <b>样例 {i + 1}</b>
              <div className="btn-group small">
                <button type="button" onClick={() => moveSample(i, -1)} disabled={i === 0}>
                  ↑
                </button>
                <button type="button" onClick={() => moveSample(i, 1)} disabled={i === p.samples.length - 1}>
                  ↓
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => onChange({ samples: p.samples.filter((_, j) => j !== i) })}
                >
                  删除
                </button>
              </div>
            </div>
            {p.interactive ? (
              <label className="field">
                <span className="field-label">
                  交互过程：<code>&lt;</code> 开头的行是选手程序读入的，<code>&gt;</code> 开头的行是选手程序输出的
                </span>
                <textarea
                  className="mono"
                  rows={Math.max(4, s.interaction.split("\n").length + 1)}
                  value={s.interaction}
                  placeholder={"< 10\n> ? 5\n< >\n> ! 7"}
                  onChange={(e) => setSample(i, { interaction: e.target.value })}
                />
              </label>
            ) : (
              <div className="row">
                <label className="field">
                  <span className="field-label">输入</span>
                  <textarea
                    className="mono"
                    rows={Math.max(3, s.input.split("\n").length + 1)}
                    value={s.input}
                    onChange={(e) => setSample(i, { input: e.target.value })}
                  />
                </label>
                <label className="field">
                  <span className="field-label">输出</span>
                  <textarea
                    className="mono"
                    rows={Math.max(3, s.output.split("\n").length + 1)}
                    value={s.output}
                    onChange={(e) => setSample(i, { output: e.target.value })}
                  />
                </label>
              </div>
            )}
            <MarkdownField
              onPasteText={onPasteText}
              label="样例解释（可选，显示在该样例下方）"
              value={s.explanation}
              onChange={(v) => setSample(i, { explanation: v })}
              minHeight={40}
              onImage={onImage}
            />
          </div>
        ))}
        <button type="button" onClick={() => onChange({ samples: [...p.samples, newSample()] })}>
          + 添加样例
        </button>
      </section>

      <section className="card">
        <h3>{zh ? "提示" : "Note"}</h3>
        <MarkdownField
          onPasteText={onPasteText}
          label="提示 / 说明（可选）"
          value={p.notes}
          onChange={(v) => onChange({ notes: v })}
          onImage={onImage}
        />
      </section>
    </div>
  );
}

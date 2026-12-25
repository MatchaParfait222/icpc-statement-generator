import { useMemo, useState } from "react";
import { Modal } from "./Dialogs.tsx";
import { parseLuogu, type LuoguProblem } from "../luogu.ts";

interface Props {
  /** Title of the problem being edited, if any (offers "fill this problem"). */
  current: string | null;
  onImport: (ps: LuoguProblem[], intoCurrent: boolean) => void;
  onClose: () => void;
}

export default function LuoguDialog({ current, onImport, onClose }: Props) {
  const [text, setText] = useState("");
  const ps = useMemo(() => (text.trim() ? parseLuogu(text) : null), [text]);
  return (
    <Modal title="从洛谷导入题面" onClose={onClose}>
      <p className="muted">
        在洛谷题目页点“复制 Markdown”，粘贴到下面（可以一次粘贴多道题）。会自动拆成标题、题目描述（含题目背景）、输入/输出格式、样例和提示；
        题面里洛谷图床的图片会自动下载到“图片”页。时间、空间限制不在复制内容里，需要自己填。
      </p>
      <textarea
        className="luogu-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"# P1001 A+B Problem\n\n## 题目描述\n\n……"}
        autoFocus
        spellCheck={false}
      />
      {text.trim() && !ps && <div className="diag warn">没有认出洛谷题面：至少需要“题目描述 / 输入格式 / 输出格式”中的两个二级标题。</div>}
      {ps && (
        <ul className="import-report">
          {ps.map((p, i) => (
            <li key={i}>
              {[p.pid, p.title].filter(Boolean).join(" ") || "（无标题）"} · {p.samples.length} 组样例
              {p.notes ? " · 有提示" : ""}
            </li>
          ))}
        </ul>
      )}
      <div className="modal-actions">
        <button type="button" onClick={onClose}>
          取消
        </button>
        {current !== null && (
          <button type="button" disabled={!ps} onClick={() => ps && onImport(ps, true)}>
            填入当前题目{current ? `“${current}”` : ""}
            {ps && ps.length > 1 ? `（其余 ${ps.length - 1} 题新建）` : ""}
          </button>
        )}
        <button type="button" className="primary" disabled={!ps} onClick={() => ps && onImport(ps, false)}>
          新建{ps && ps.length > 1 ? ` ${ps.length} 道` : ""}题目
        </button>
      </div>
    </Modal>
  );
}

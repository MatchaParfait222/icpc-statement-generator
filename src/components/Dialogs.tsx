import { useEffect, useState, type ReactNode } from "react";
import { deleteDoc, listDocs, type DocMeta } from "../storage.ts";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function DocsDialog({
  currentId,
  onOpen,
  onClose,
}: {
  currentId: string;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const [docs, setDocs] = useState<DocMeta[] | null>(null);
  useEffect(() => {
    void listDocs().then(setDocs);
  }, []);
  return (
    <Modal title="我的文档（保存在本浏览器）" onClose={onClose}>
      {!docs ? (
        <p className="muted">加载中…</p>
      ) : docs.length === 0 ? (
        <p className="muted">还没有保存的文档。</p>
      ) : (
        <ul className="doc-list">
          {docs.map((d) => (
            <li key={d.id} className={d.id === currentId ? "current" : ""}>
              <button type="button" className="doc-open" onClick={() => onOpen(d.id)}>
                <b>{d.title}</b>
                <span className="muted">
                  {d.problems} 题 · {new Date(d.updatedAt).toLocaleString()}
                  {d.id === currentId && " · 当前"}
                </span>
              </button>
              <button
                type="button"
                className="danger small"
                disabled={d.id === currentId}
                onClick={async () => {
                  if (!confirm(`删除“${d.title}”？此操作不可撤销。`)) return;
                  await deleteDoc(d.id);
                  setDocs(await listDocs());
                }}
              >
                删除
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="使用说明" onClose={onClose}>
      <div className="help">
        <h3>基本流程</h3>
        <ol>
          <li>
            在“比赛设置”里填写比赛名称、选择版式（Modern / Classic / World Finals）和语言；也可以点“从 PDF
            导入…”，上传一份现有题面，自动识别它的版式套用过来，再在“版式细节”里微调。
          </li>
          <li>左侧添加题目，分别填写题目描述、输入、输出、样例和提示。右侧实时预览。</li>
          <li>点击“下载 PDF”得到排好的题目册。所有内容自动保存在浏览器本地；“导出 JSON”可备份或分享。</li>
        </ol>
        <h3>Markdown 语法</h3>
        <ul>
          <li>
            行内公式 <code>$a_i \le 10^9$</code>，独立公式 <code>$$ \sum_{"{i=1}"}^n a_i $$</code>（LaTeX 语法，由 MiTeX
            转换）。
          </li>
          <li>
            <code>**粗体**</code>、<code>*斜体*</code>、<code>`代码`</code>、列表、引用、GFM 表格、脚注 <code>[^1]</code>
            、代码块 <code>```cpp</code>。
          </li>
          <li>
            图片：先在“图片”页上传，或直接粘贴/拖进编辑框。尺寸写在标题里：
            <code>![](tree.png "width=40%")</code>、<code>"height=3cm left"</code>。
          </li>
          <li>
            需要特殊排版时，可以写原生 Typst：<code>```typst-render</code> 代码块中的内容会原样插入。
          </li>
          <li>
            强制分页：单独一行 <code>&lt;pagebreak/&gt;</code>。
          </li>
          <li>
            表格合并单元格：单元格里只写 <code>^</code> 表示与上方合并，只写 <code>&lt;</code> 表示与左侧合并（兼容洛谷{" "}
            <code>::cute-table</code> 写法）。
          </li>
          <li>中文没有斜体，<code>*强调*</code> 中的中文会用楷体排版。</li>
        </ul>
        <h3>从洛谷导入</h3>
        <p>
          在洛谷题目页点“复制 Markdown”，然后直接粘贴到任意一个题面栏里，会提示自动拆分成标题、题目描述（含背景）、输入/输出格式、样例和提示；
          也可以点左侧“+ 从洛谷导入”一次粘贴多道题。洛谷图床的图片会自动下载。时间、空间限制需要自己填。
        </p>
        <h3>洛谷扩展语法</h3>
        <ul>
          <li>
            提示框：<code>:::info[标题]</code> … <code>:::</code>，还有 <code>success</code> / <code>warning</code> /{" "}
            <code>error</code>；<code>{"{open}"}</code> 可写可不写（PDF 中总是展开）。嵌套时外层多加一个冒号，如{" "}
            <code>::::info</code>。
          </li>
          <li>
            对齐：<code>:::align{"{center}"}</code> / <code>:::align{"{right}"}</code>；题记：<code>:::epigraph[——出处]</code>。
          </li>
          <li>
            代码块参数：<code>```cpp line-numbers lines=2-3</code>（行号、高亮第 2–3 行）。
          </li>
          <li>
            B 站视频 <code>![](bilibili:BV…)</code> 在 PDF 中显示为链接。
          </li>
        </ul>
        <h3>题目很多时</h3>
        <p>
          超过 8 题时，预览默认只显示正在编辑的那一题（在“比赛设置”页时显示封面和第一题），编辑更流畅；可以在预览栏切换“整本”。
          下载 PDF 总是生成整本。封面题目列表会按题数自动排成一到三栏。
        </p>
        <h3>交互题</h3>
        <p>
          勾选“交互题”后，样例写成交互过程：<code>&lt;</code> 开头的行是选手程序<b>读入</b>的，<code>&gt;</code>
          开头的行是选手程序<b>输出</b>的，排版时分左右两栏交错显示。
        </p>
        <h3>导出 Typst 项目</h3>
        <p>
          “导出 Typst 项目”会下载一个 zip，包含模板、内容和字体，可以用 Typst CLI 本地编译、进一步修改：
          <br />
          <code>typst compile --root . --font-path fonts template/main.typ problems.pdf</code>
        </p>
      </div>
    </Modal>
  );
}

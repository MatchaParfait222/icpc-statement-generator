import { useRef, useState } from "react";
import type { ContestDoc, ImageAsset } from "../types.ts";

interface Props {
  doc: ContestDoc;
  onUpload: (files: File[]) => Promise<void>;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

function dataUrl(img: ImageAsset) {
  return `data:${img.mime};base64,${img.data}`;
}

function sizeOf(img: ImageAsset) {
  const bytes = Math.round((img.data.length * 3) / 4);
  return bytes > 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(1) + " MB" : Math.ceil(bytes / 1024) + " KB";
}

export default function ImagesEditor({ doc, onUpload, onRename, onDelete }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState("");
  const [dragging, setDragging] = useState(false);

  const copy = async (name: string) => {
    const md = `![](${name})`;
    try {
      await navigator.clipboard.writeText(md);
      setCopied(name);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      prompt("复制下面的 Markdown：", md);
    }
  };

  return (
    <div className="editor-form">
      <h2>图片</h2>
      <p className="muted">
        上传后在 Markdown 里用 <code>![](文件名)</code> 引用。可在标题里写尺寸和对齐，例如{" "}
        <code>![](tree.png "width=40% right")</code>。支持 PNG、JPG、GIF、SVG。图片保存在浏览器本地，导出 JSON
        时会一并打包。
      </p>
      <div
        className={"dropzone" + (dragging ? " dragging" : "")}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void onUpload(Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/")));
        }}
      >
        点击选择或拖入图片
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/svg+xml,image/webp"
          multiple
          hidden
          onChange={(e) => {
            void onUpload(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </div>
      <div className="image-grid">
        {doc.images.map((img) => (
          <div className="image-card" key={img.id}>
            <div className="thumb">
              <img src={dataUrl(img)} alt={img.name} />
            </div>
            <input
              type="text"
              value={img.name}
              onChange={(e) => onRename(img.id, e.target.value)}
              title="文件名（Markdown 中引用的名字）"
            />
            <div className="image-meta">
              <span className="muted">{sizeOf(img)}</span>
              <div className="btn-group small">
                <button type="button" onClick={() => void copy(img.name)}>
                  {copied === img.name ? "已复制" : "复制 Markdown"}
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    if (confirm(`删除图片 ${img.name}？`)) onDelete(img.id);
                  }}
                >
                  删除
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

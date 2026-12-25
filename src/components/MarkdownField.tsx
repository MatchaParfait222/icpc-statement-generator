import { useMemo } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { EditorView } from "@codemirror/view";

interface Props {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  minHeight?: number;
  hint?: string;
  /** Upload a pasted / dropped image and return the name to reference it by. */
  onImage?: (file: File) => Promise<string>;
}

function imageFiles(list: FileList | null | undefined): File[] {
  return Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
}

export default function MarkdownField({ label, value, onChange, placeholder, minHeight = 90, hint, onImage }: Props) {
  const extensions = useMemo(() => {
    const insertImages = (view: EditorView, files: File[], pos?: number) => {
      if (!onImage) return;
      void (async () => {
        for (const f of files) {
          const name = await onImage(f);
          const at = pos ?? view.state.selection.main.head;
          const text = `![](${name})`;
          view.dispatch({ changes: { from: at, insert: text }, selection: { anchor: at + text.length } });
        }
      })();
    };
    return [
      markdown(),
      EditorView.lineWrapping,
      EditorView.domEventHandlers({
        paste(e, view) {
          const files = imageFiles(e.clipboardData?.files);
          if (!files.length || !onImage) return false;
          e.preventDefault();
          insertImages(view, files);
          return true;
        },
        drop(e, view) {
          const files = imageFiles(e.dataTransfer?.files);
          if (!files.length || !onImage) return false;
          e.preventDefault();
          const pos = view.posAtCoords({ x: e.clientX, y: e.clientY }) ?? undefined;
          insertImages(view, files, pos);
          return true;
        },
      }),
    ];
  }, [onImage]);

  return (
    <div className="field">
      <div className="field-label">
        <span>{label}</span>
        {hint && <span className="field-hint">{hint}</span>}
      </div>
      <CodeMirror
        className="md-editor"
        value={value}
        onChange={onChange}
        extensions={extensions}
        placeholder={placeholder}
        minHeight={minHeight + "px"}
        basicSetup={{
          lineNumbers: false,
          foldGutter: false,
          highlightActiveLine: false,
          highlightActiveLineGutter: false,
          autocompletion: false,
        }}
      />
    </div>
  );
}

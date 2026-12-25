// Reads the geometry of a PDF with pdf.js: text runs (with real font names)
// and the boxes of images / vector paths. Coordinates are in PDF points with
// the origin at the top left of the page.
import type * as PdfJs from "pdfjs-dist";

export interface TextRun {
  text: string;
  x: number;
  /** Baseline, from the top of the page. */
  y: number;
  width: number;
  size: number;
  /** PostScript name without subset prefix, e.g. "NimbusSanL-Bold". */
  font: string;
}

export interface Box {
  kind: "image" | "path";
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface PageGeometry {
  index: number;
  width: number;
  height: number;
  runs: TextRun[];
  boxes: Box[];
}

type Matrix = [number, number, number, number, number, number];
const mul = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m: Matrix, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

function boxOf(m: Matrix, x0: number, y0: number, x1: number, y1: number, kind: Box["kind"], h: number): Box | null {
  const pts = [apply(m, x0, y0), apply(m, x1, y0), apply(m, x0, y1), apply(m, x1, y1)];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => h - p[1]);
  const b = { kind, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  return Number.isFinite(b.x0 + b.x1 + b.y0 + b.y1) ? b : null;
}

/** Bounding box [minX, minY, maxX, maxY] of a constructPath op, across pdf.js versions. */
function pathBounds(args: unknown[]): number[] | null {
  for (let i = args.length - 1; i >= 0; i--) {
    const a = args[i] as ArrayLike<number> | null;
    if (a && typeof a === "object" && "length" in a && a.length === 4 && [...Array.from(a)].every(Number.isFinite)) {
      return Array.from(a);
    }
  }
  return null;
}

export async function readPdf(
  pdfjs: typeof PdfJs,
  data: Uint8Array,
  opts: { maxPages?: number; onProgress?: (done: number, total: number) => void } = {},
): Promise<{ pages: PageGeometry[]; numPages: number; doc: PdfJs.PDFDocumentProxy; destroy: () => Promise<void> }> {
  const task = pdfjs.getDocument({ data, fontExtraProperties: true });
  const doc = await task.promise;
  const total = Math.min(doc.numPages, opts.maxPages ?? 60);
  const pages: PageGeometry[] = [];
  const OPS = pdfjs.OPS;
  for (let i = 1; i <= total; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const [vx0, vy0] = [page.view[0], page.view[1]];
    const H = vp.height;
    // Operator list first: it makes pdf.js load the fonts, whose real names we need.
    const ops = await page.getOperatorList();
    const content = await page.getTextContent();
    const fontName = (id: string): string => {
      try {
        const f = page.commonObjs.get(id) as { name?: string } | undefined;
        return (f?.name ?? "").replace(/^[A-Z]{6}\+/, "");
      } catch {
        return "";
      }
    };
    const names = new Map<string, string>();
    const runs: TextRun[] = [];
    for (const it of content.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      const t = it.transform as number[];
      const size = Math.hypot(t[2], t[3]) || Math.hypot(t[0], t[1]);
      if (!names.has(it.fontName)) names.set(it.fontName, fontName(it.fontName));
      runs.push({
        text: it.str,
        x: t[4] - vx0,
        y: H - (t[5] - vy0),
        width: it.width,
        size,
        font: names.get(it.fontName) ?? "",
      });
    }
    // Images and filled / stroked paths, through the current transformation matrix.
    const boxes: Box[] = [];
    let ctm: Matrix = [1, 0, 0, 1, -vx0, -vy0];
    const stack: Matrix[] = [];
    const { fnArray, argsArray } = ops;
    for (let k = 0; k < fnArray.length; k++) {
      const fn = fnArray[k];
      const args = (argsArray[k] ?? []) as unknown[];
      if (fn === OPS.save) stack.push(ctm);
      else if (fn === OPS.restore) ctm = stack.pop() ?? ctm;
      else if (fn === OPS.transform) ctm = mul(ctm, args as unknown as Matrix);
      else if (fn === OPS.paintFormXObjectBegin) {
        stack.push(ctm);
        const m = args[0] as number[] | null;
        if (m && m.length === 6) ctm = mul(ctm, m as Matrix);
      } else if (fn === OPS.paintFormXObjectEnd) ctm = stack.pop() ?? ctm;
      else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageMaskXObject) {
        const b = boxOf(ctm, 0, 0, 1, 1, "image", H);
        if (b) boxes.push(b);
      } else if (fn === OPS.constructPath) {
        const bb = pathBounds(args);
        if (bb) {
          const b = boxOf(ctm, bb[0], bb[1], bb[2], bb[3], "path", H);
          if (b) boxes.push(b);
        }
      }
    }
    pages.push({ index: i - 1, width: vp.width, height: H, runs, boxes });
    page.cleanup();
    opts.onProgress?.(i, total);
  }
  return { pages, numPages: doc.numPages, doc, destroy: () => task.destroy() };
}

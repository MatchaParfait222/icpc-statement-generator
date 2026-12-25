// Browser entry for "import layout from PDF". Loaded on demand (pdf.js is
// about 1.7 MB), and the PDF never leaves the browser.
// The legacy build: the modern one needs very recent browsers (Promise.try).
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.min.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { readPdf } from "./read.ts";
import { analyze, type Detected } from "./analyze.ts";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export interface PdfImportResult extends Detected {
  /** PNG of the header logo (when the header is a graphic). */
  headerImage: Blob | null;
  numPages: number;
}

export async function importPdf(file: File, onProgress: (msg: string) => void): Promise<PdfImportResult> {
  const data = new Uint8Array(await file.arrayBuffer());
  onProgress("正在读取 PDF…");
  const { pages, numPages, doc, destroy } = await readPdf(pdfjs, data, {
    maxPages: 40,
    onProgress: (i, n) => onProgress(`正在分析第 ${i} / ${n} 页…`),
  });
  try {
    const detected = analyze(pages);
    let headerImage: Blob | null = null;
    if (detected.headerCrop) {
      onProgress("正在截取页眉图片…");
      headerImage = await renderCrop(doc, detected.headerCrop).catch(() => null);
    }
    return { ...detected, headerImage, numPages };
  } finally {
    void destroy();
  }
}

/** Renders a region of a page (in PDF points from the top left) to a PNG. */
async function renderCrop(doc: pdfjs.PDFDocumentProxy, crop: NonNullable<Detected["headerCrop"]>): Promise<Blob | null> {
  const page = await doc.getPage(crop.page + 1);
  const scale = 4; // ~288 dpi
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport, background: "#ffffff" }).promise;
  const out = document.createElement("canvas");
  out.width = Math.round((crop.x1 - crop.x0) * scale);
  out.height = Math.round((crop.y1 - crop.y0) * scale);
  const ctx = out.getContext("2d");
  if (!ctx || !out.width || !out.height) return null;
  ctx.drawImage(canvas, crop.x0 * scale, crop.y0 * scale, out.width, out.height, 0, 0, out.width, out.height);
  return new Promise((resolve) => out.toBlob(resolve, "image/png"));
}

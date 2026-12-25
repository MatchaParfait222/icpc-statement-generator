// Splits typst.ts' one-big-SVG output into one small SVG per page plus one
// invisible SVG holding the shared definitions (glyph outlines, clip paths),
// so that the preview can keep only the pages near the viewport in the DOM.
// A 30-problem set is ~7 MB of SVG; as one DOM tree it costs the browser
// hundreds of MB.

const SVG_NS = "http://www.w3.org/2000/svg";

export interface SplitSvg {
  /** Shared <defs> (glyphs are referenced by id from every page). */
  defs: SVGSVGElement;
  pages: { width: number; height: number; html: string }[];
}

export function splitSvg(svgText: string): SplitSvg | null {
  // typst.ts' SVG is meant to be inserted as HTML (it is not always valid XML),
  // so parse it with the HTML parser.
  const tpl = document.createElement("template");
  tpl.innerHTML = svgText;
  const root = tpl.content.querySelector("svg");
  if (!root) return null;
  // The embedded script, styles and text layer are for typst.ts' interactive
  // viewer. Its global CSS (".tsel { position: fixed; width: 100% … }",
  // "svg { fill: none }") would otherwise leak into the whole page.
  root.querySelectorAll("script, style, foreignObject").forEach((s) => s.remove());
  const pages: SplitSvg["pages"] = [];
  for (const g of Array.from(root.querySelectorAll("g.typst-page"))) {
    const width = Number(g.getAttribute("data-page-width")) || 595;
    const height = Number(g.getAttribute("data-page-height")) || 842;
    g.removeAttribute("transform");
    g.remove();
    pages.push({
      width,
      height,
      html: `<svg xmlns="${SVG_NS}" xmlns:xlink="http://www.w3.org/1999/xlink" class="preview-svg" viewBox="0 0 ${width} ${height}">${g.outerHTML}</svg>`,
    });
  }
  // What is left is definitions only.
  root.removeAttribute("width");
  root.removeAttribute("height");
  root.removeAttribute("viewBox");
  root.setAttribute("class", "preview-defs");
  root.setAttribute("aria-hidden", "true");
  root.setAttribute("width", "0");
  root.setAttribute("height", "0");
  return { defs: root as SVGSVGElement, pages };
}

/** Parses one page produced by splitSvg. */
export function pageElement(html: string): SVGSVGElement | null {
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  return tpl.content.querySelector("svg");
}

const PAGE_GAP = 14;

/** Insert gaps and white backgrounds between the pages of typst.ts' SVG. */
export function layoutSvg(svgText: string): SVGSVGElement | null {
  // typst.ts' SVG is meant to be inserted as HTML (it is not always valid XML),
  // so parse it with the HTML parser.
  const tpl = document.createElement("template");
  tpl.innerHTML = svgText;
  const root = tpl.content.querySelector("svg");
  if (!root) return null;
  const pages = Array.from(root.querySelectorAll("g.typst-page"));
  let y = 0;
  let width = 0;
  for (const g of pages) {
    const w = Number(g.getAttribute("data-page-width")) || 595;
    const h = Number(g.getAttribute("data-page-height")) || 842;
    width = Math.max(width, w);
    g.setAttribute("transform", `translate(0, ${y})`);
    const bg = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    bg.setAttribute("width", String(w));
    bg.setAttribute("height", String(h));
    bg.setAttribute("fill", "#fff");
    bg.setAttribute("stroke", "#c3c8d4");
    bg.setAttribute("stroke-width", "0.6");
    bg.setAttribute("class", "page-bg");
    g.insertBefore(bg, g.firstChild);
    y += h + PAGE_GAP;
  }
  if (pages.length) {
    const total = y - PAGE_GAP;
    root.setAttribute("viewBox", `0 0 ${width} ${total}`);
    root.removeAttribute("width");
    root.removeAttribute("height");
    root.setAttribute("data-pages", String(pages.length));
    root.style.aspectRatio = `${width} / ${total}`;
  }
  // The embedded script, styles and text layer are for typst.ts' interactive
  // viewer. Its global CSS (".tsel { position: fixed; width: 100% … }",
  // "svg { fill: none }") would otherwise leak into the whole page.
  root.querySelectorAll("script, style, foreignObject").forEach((s) => s.remove());
  return root;
}


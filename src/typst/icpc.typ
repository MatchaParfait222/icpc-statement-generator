// ICPC-style problem set template. Every layout decision comes from
// `c.layout` (see LayoutSpec in src/types.ts); the presets are
//   modern:  NWERC / BAPC / ICPC Asia (Kattis problemtools, regional look)
//   classic: NEERC / Petrozavodsk (olymp.sty)
//   wf:      ICPC World Finals (Kattis problemtools, finals look)

// CJK fonts are only loaded (and listed) when the document needs them.
#let cjk = sys.inputs.at("cjk", default: "1") == "1"
// "ICPC Serif/Sans/Kai SC" are GB2312 subsets of Source Han Serif / Source Han
// Sans / LXGW WenKai, renamed as the SIL OFL requires for modified versions.
#let cjk-serif = "ICPC Serif SC"
#let cjk-sans = "ICPC Sans SC"
#let cjk-kai = "ICPC Kai SC"
#let cjk-tail(f) = if cjk { (f,) } else { () }
// Blackboard bold (\mathbb, and ℝ ℤ … typed in text such as problem letters)
// from Fira Math (digits from STIX Two Math): a sans
// double-struck that holds up next to bold headings; Latin Modern Math draws a
// thin, open outline.
#let bb-font = (
  name: "ICPC Math BB",
  covers: regex("[\u{1D538}-\u{1D56B}\u{1D7D8}-\u{1D7E1}\u{2102}\u{210D}\u{2115}\u{2119}\u{211A}\u{211D}\u{2124}\u{213C}-\u{2140}\u{2145}-\u{2149}]"),
)

// "lm": Latin Modern (TeX look). "times": TeX Gyre Termes / Heros / Cursor,
// metric clones of Times, Helvetica and Courier (as with \usepackage{times}).
#let font-sets = (
  lm: (
    serif: (bb-font, "Latin Modern Roman",) + cjk-tail(cjk-serif),
    sans: (bb-font, "Latin Modern Sans",) + cjk-tail(cjk-sans),
    mono: (bb-font, "Latin Modern Mono",) + cjk-tail(cjk-sans),
    math: (bb-font, "Latin Modern Math"),
  ),
  times: (
    serif: (bb-font, "TeX Gyre Termes",) + cjk-tail(cjk-serif),
    sans: (bb-font, "TeX Gyre Heros",) + cjk-tail(cjk-sans),
    mono: (bb-font, "TeX Gyre Cursor",) + cjk-tail(cjk-sans),
    math: (bb-font, "TeX Gyre Termes Math"),
  ),
)

// CJK fonts have no italics: emphasized CJK text is set in Kai (楷体), as in
// Chinese typesetting (ctex does the same for \emph). Latin text stays italic.
#let cjk-emph(body) = {
  show emph: it => context {
    let fonts = text.font
    let fonts = if type(fonts) == array { fonts } else { (fonts,) }
    // Typst reports family names in lower case.
    let swap = (lower(cjk-serif), lower(cjk-sans))
    set text(font: fonts.map(f => if type(f) == str and lower(f) in swap { cjk-kai } else { f }))
    it
  }
  body
}

#let i18n = (
  en: (
    problem: "Problem",
    problems: "Problems",
    input: "Input",
    output: "Output",
    interaction: "Interaction",
    note: "Note",
    example: "Example",
    examples: "Examples",
    sample-input: "Sample Input",
    sample-output: "Sample Output",
    sample-interaction: "Sample Interaction",
    explanation: n => [Explanation of sample #n],
    read: "Read",
    write: "Write",
    time-limit: "Time limit",
    memory-limit: "Memory limit",
    input-file: "Input file",
    output-file: "Output file",
    std-in: "standard input",
    std-out: "standard output",
    interactive-note: "This is an interactive problem.",
    page: (n, total) => [Page #n of #total],
    blank: "This page is intentionally left blank.",
    colon: ":",
    sep: ": ",
  ),
  zh: (
    problem: "题目",
    problems: "题目列表",
    input: "输入格式",
    output: "输出格式",
    interaction: "交互格式",
    note: "提示",
    example: "样例",
    examples: "样例",
    sample-input: "样例输入",
    sample-output: "样例输出",
    sample-interaction: "样例交互",
    explanation: n => [样例 #n 解释],
    read: "读入",
    write: "输出",
    time-limit: "时间限制",
    memory-limit: "空间限制",
    input-file: "输入文件",
    output-file: "输出文件",
    std-in: "标准输入",
    std-out: "标准输出",
    interactive-note: "这是一道交互题。",
    page: (n, total) => [第 #n 页，共 #total 页],
    blank: "本页有意留空。",
    colon: "：",
    sep: "：",
  ),
)

// Unicode sub/superscript characters (M₁₁, x²) are missing from Latin Modern,
// so runs of them are typeset with `sub` / `super` in the current font instead.
#let sub-chars = (
  "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9",
  "₊": "+", "₋": "−", "₌": "=", "₍": "(", "₎": ")",
  "ₐ": "a", "ₑ": "e", "ₒ": "o", "ₓ": "x", "ₔ": "ə", "ₕ": "h", "ₖ": "k", "ₗ": "l", "ₘ": "m",
  "ₙ": "n", "ₚ": "p", "ₛ": "s", "ₜ": "t", "ᵢ": "i", "ⱼ": "j", "ᵣ": "r", "ᵤ": "u", "ᵥ": "v",
)
#let super-chars = (
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
  "⁺": "+", "⁻": "−", "⁼": "=", "⁽": "(", "⁾": ")", "ⁿ": "n", "ⁱ": "i",
)
#let script-run(chars) = "[" + chars.keys().join() + "]+"
#let unicode-scripts(body) = {
  show regex(script-run(sub-chars)): it => sub(it.text.clusters().map(c => sub-chars.at(c, default: c)).join())
  show regex(script-run(super-chars)): it => super(it.text.clusters().map(c => super-chars.at(c, default: c)).join())
  body
}

#let maybe-include(path) = if path != none { include path }

#let sample-text(s) = if s == "" { v(0.6em) } else { raw(s, block: true) }

// Problem lookup for page footers: the last problem that started on or before
// the current page.
#let current-problem() = {
  let pg = here().page()
  let ps = query(<icpc-problem>).filter(m => m.location().page() <= pg)
  if ps.len() > 0 { ps.last().value } else { none }
}

// User overrides of label texts (LayoutSpec.labels uses camelCase keys).
#let label-keys = (
  problem: "problem", problems: "problems", input: "input", output: "output",
  interaction: "interaction", note: "note", example: "example", examples: "examples",
  sampleInput: "sample-input", sampleOutput: "sample-output", sampleInteraction: "sample-interaction",
  timeLimit: "time-limit", memoryLimit: "memory-limit", inputFile: "input-file", outputFile: "output-file",
)
#let labels-for(c) = {
  let lb = i18n.at(c.lang, default: i18n.en)
  for (k, v) in c.layout.at("labels", default: (:)) {
    if k in label-keys and type(v) == str and v.trim() != "" { lb.insert(label-keys.at(k), v.trim()) }
  }
  lb
}

// ---------------------------------------------------------------- samples ---

#let interaction-table(rows, lb, header-left, header-right, frame: 0.6pt) = {
  let n = rows.len()
  let cells = ()
  for r in rows {
    if r.dir == "read" { cells += (sample-text(r.text), []) } else { cells += ([], sample-text(r.text)) }
  }
  if n == 0 { cells = ([], []) }
  let n = calc.max(n, 1)
  table(
    columns: (1fr, 1fr),
    inset: (x: 5pt, y: 3.5pt),
    stroke: (x, y) => if y == 0 { none } else {
      (
        left: frame,
        right: frame,
        top: if y == 1 { frame } else { none },
        bottom: if y == n { frame } else { none },
      )
    },
    table.header(header-left, header-right),
    ..cells,
  )
}

// "Sample Input 1 | Sample Output 1" box per sample (Kattis problemtools).
#let box-sample(i, sm, lb, interactive, hf) = {
  let head(body) = text(font: hf, weight: "bold", body)
  block(above: 1.3em, below: 1.1em, {
    if interactive {
      align(center, head[#lb.sample-interaction #(i + 1)])
      v(-0.3em)
      interaction-table(sm.interaction, lb, head(lb.read), head(lb.write))
    } else {
      table(
        columns: (1fr, 1fr),
        inset: (x: 5pt, y: 3.5pt),
        stroke: (x, y) => if y == 0 { none } else { 0.6pt },
        table.header(head[#lb.sample-input #(i + 1)], head[#lb.sample-output #(i + 1)]),
        sample-text(sm.input), sample-text(sm.output),
      )
    }
  })
  maybe-include(sm.explanation)
}

// One "standard input | standard output" table with all samples (olymp.sty).
#let table-samples(p, lb, c) = {
  let in-name = if p.inputFile != "" { p.inputFile } else { lb.std-in }
  let out-name = if p.outputFile != "" { p.outputFile } else { lb.std-out }
  let head(body) = text(weight: "bold", body)
  heading(level: 2, if p.samples.len() == 1 { lb.example } else { lb.examples })
  if p.interactive {
    for (i, sm) in p.samples.enumerate() {
      block(above: 0.8em, below: 0.8em, interaction-table(sm.interaction, lb, head(in-name), head(out-name), frame: 0.5pt))
      maybe-include(sm.explanation)
    }
  } else {
    block(above: 0.8em, below: 1em, table(
      columns: (1fr, 1fr),
      inset: (x: 5pt, y: 4pt),
      stroke: 0.5pt,
      table.header(head(raw(in-name)), head(raw(out-name))),
      ..p.samples.map(sm => (sample-text(sm.input), sample-text(sm.output))).flatten(),
    ))
    let ex = p.samples.enumerate().filter(((i, sm)) => sm.explanation != none)
    for (i, sm) in ex {
      if p.samples.len() > 1 { block(below: 0.5em, emph((lb.explanation)(i + 1))) }
      maybe-include(sm.explanation)
    }
  }
}

// --------------------------------------------------------------- problems ---

#let limit-lines(p, c, lb) = {
  let lines = ()
  if c.showIOFiles {
    lines.push(([#lb.input-file#lb.colon], if p.inputFile != "" { p.inputFile } else { lb.std-in }))
    lines.push(([#lb.output-file#lb.colon], if p.outputFile != "" { p.outputFile } else { lb.std-out }))
  }
  if p.timeLimit != "" { lines.push(([#lb.time-limit#lb.colon], p.timeLimit)) }
  if c.showMemoryLimit and p.memoryLimit != "" { lines.push(([#lb.memory-limit#lb.colon], p.memoryLimit)) }
  lines
}

#let problem-body(p, lb, c, sample-fn) = {
  maybe-include(p.legend)
  if p.input != none {
    heading(level: 2, lb.input)
    include p.input
  }
  if p.output != none {
    heading(level: 2, lb.output)
    include p.output
  }
  if p.interactive and p.interaction != none {
    heading(level: 2, lb.interaction)
    include p.interaction
  }
  sample-fn()
  if p.notes != none {
    heading(level: 2, lb.note)
    include p.notes
  }
}

// Problem heading. `L` = c.layout, `hf` = heading font list.
#let problem-title(p, c, lb, L, hf) = {
  let lines = limit-lines(p, c, lb)
  let size = L.titleSize * 1pt
  let weight = if L.titleBold { "bold" } else { "regular" }
  if L.titleLayout == "inline" {
    // "A   Title"                                   Time limit: 1s
    block(below: 1.7em, width: 100%, grid(
      columns: (1fr, auto),
      column-gutter: 1em,
      align: (left + bottom, right + bottom),
      text(font: hf, size: size, weight: weight, {
        box(p.letter)
        h(0.9em)
        p.title
      }),
      text(font: hf, size: 0.85em, stack(spacing: 0.45em, ..lines.map(((k, v)) => align(right)[#k #v]))),
    ))
  } else if L.titleLayout == "centered" {
    //            Problem A
    //              Title
    //      Time limit: 2 seconds
    block(below: 1.35em, width: 100%, align(center, {
      set par(justify: false, leading: 0.3em)
      set text(font: hf, weight: weight)
      stack(
        spacing: 0.42em,
        text(size: size)[#lb.problem #p.letter],
        text(size: size * 0.833, p.title),
        ..lines.map(((k, v)) => text(size: size * 0.694)[#k #v]),
      )
    }))
  } else {
    // Problem A. Title
    // Time limit:   2 seconds
    block(below: 1.1em, text(font: hf, size: size, weight: weight)[#lb.problem #p.letter. #p.title])
    if lines.len() > 0 {
      block(below: 1.5em, grid(columns: 2, column-gutter: 1.2em, row-gutter: 0.55em, ..lines.flatten()))
    }
  }
}

#let problem(p, c, lb, L, hf) = {
  problem-title(p, c, lb, L, hf)
  problem-body(p, lb, c, () => {
    if L.sampleStyle == "table" {
      if p.samples.len() > 0 { table-samples(p, lb, c) }
    } else {
      for (i, sm) in p.samples.enumerate() { box-sample(i, sm, lb, p.interactive, hf) }
    }
  })
}

// ------------------------------------------------------------------ cover ---

// Cover problem list. Up to 13 problems: one centred column (as in most
// regional problem sets); more are split column-major into 2 or 3 columns
// (A–M | N–Z | …) with a smaller font, so 30+ problems still fit the cover.
#let problem-list(problems, font) = {
  let n = problems.len()
  let ncol = if n <= 13 { 1 } else if n <= 30 { 2 } else { 3 }
  let rows = calc.ceil(n / ncol)
  // The cover has room for ~16 rows at full size; only shrink beyond that
  // (and a little for three columns, which are narrow).
  let size = if rows > 16 { 0.88em } else if ncol == 3 { 0.9em } else { 1.1em }
  let gap = if rows > 16 { 0.42em } else { 0.6em }
  let entry(p) = (align(right, p.letter), align(left, p.title))
  set text(font: font, size: size)
  set par(justify: false, leading: 0.4em)
  if ncol == 1 {
    grid(columns: 2, column-gutter: 1.4em, row-gutter: gap, ..problems.map(entry).flatten())
  } else {
    let chunks = range(ncol).map(k => problems.slice(k * rows, calc.min(n, (k + 1) * rows)))
    // Auto-width columns, centred as a whole; Typst shrinks them (wrapping long
    // titles) only when they would not fit the page.
    grid(
      columns: (auto,) * ncol,
      column-gutter: if ncol == 2 { 3.2em } else { 1.8em },
      align: top + left,
      ..chunks.map(ps => grid(
        columns: (auto, auto),
        column-gutter: 0.9em,
        row-gutter: gap,
        ..ps.map(entry).flatten(),
      )),
    )
  }
}

#let cover-page(c, lb, hf) = page(header: none, footer: none, {
  set align(center)
  v(1.2cm)
  // Title, subtitle and date as one tight group.
  {
    set par(justify: false)
    let dl = (c.date, c.location).filter(x => x != "")
    stack(
      text(font: hf, size: 2.6em, weight: if c.layout.headingFont == "sans" { "regular" } else { "bold" }, par(
        leading: 0.4em,
        c.title,
      )),
      ..if c.subtitle != "" { (1.5em, text(size: 1.25em, emph(c.subtitle))) },
      ..if dl.len() > 0 { (if c.subtitle != "" { 0.6em } else { 1.5em }, text(size: 1.15em, dl.join("  ·  "))) },
    )
  }
  // Many problems and no pictures: the list sits in the middle of the free
  // space instead of at the bottom, far from the title.
  let many = c.coverProblemList and c.problems.len() > 13
  let centred-list = many and c.coverImages.len() == 0
  v(1fr)
  if c.coverImages.len() > 0 {
    stack(dir: ltr, spacing: 1cm, ..c.coverImages.map(path => box(image(path, height: c.coverImageHeight * 1cm))))
  }
  v(1fr)
  if c.coverProblemList and c.problems.len() > 0 {
    text(font: hf, size: 1.6em, weight: "bold", lb.problems)
    v(0.2em)
    problem-list(c.problems, hf)
  }
  if centred-list { v(1.2fr) } else { v(1.5cm) }
})

#let front-page(c, hf) = page(header: none, footer: none, {
  if c.frontTitle != "" {
    align(center, text(font: hf, size: 1.6em, weight: "bold", c.frontTitle))
    v(0.8em)
  }
  include c.front
})

// Page left empty so that the next problem starts on an odd page.
#let blank-page(L, lb, hf) = page(header: none, footer: none, {
  let t = L.at("blankPageText", default: "")
  // The default English text follows the statement language.
  if t == "This page is intentionally left blank." { t = lb.blank }
  if t != "" { align(center + horizon, text(font: hf, size: 1.3em, t)) }
})

// Footer text with {problem} {letter} {title} filled in.
#let footer-label(L, lb, pr) = {
  let t = L.at("footerText", default: "")
  if pr == none or t == "" { return none }
  // "A: Title" uses the language's separator (full-width colon in Chinese).
  let t = t.replace("{letter}: ", "{letter}" + lb.sep)
  t.replace("{problem}", lb.problem).replace("{letter}", pr.letter).replace("{title}", pr.title)
}

// ----------------------------------------------------------------- render ---

#let render(c) = {
  let lb = labels-for(c)
  let L = c.layout
  let fs = font-sets.at(L.fontSet, default: font-sets.lm)
  let hf = if L.headingFont == "sans" { fs.sans } else { fs.serif }
  let has-header-image = c.headerImage != none and L.headerStyle == "center"

  set document(title: c.title)
  show: unicode-scripts
  show: cjk-emph
  set text(
    font: fs.serif,
    size: c.fontSize * 1pt,
    lang: c.lang,
    region: if c.lang == "zh" { "cn" } else { none },
  )
  set par(justify: true, leading: 0.6em, spacing: 1em)
  show math.equation: set text(font: fs.math)
  // Courier-like fonts look small next to Times; Latin Modern Mono needs a bump.
  show raw: set text(font: fs.mono, size: if L.fontSet == "times" { 1em } else { 1.12em })
  show raw.where(block: true): set par(leading: 0.5em, justify: false)
  set list(indent: 0.6em, body-indent: 0.6em)
  set enum(indent: 0.6em, body-indent: 0.6em)
  set table(inset: 5pt)
  set footnote.entry(separator: line(length: 30%, stroke: 0.5pt))
  show link: underline.with(offset: 1.5pt, stroke: 0.4pt)

  // Headings: level 1 = problem title (rendered by `problem-title`; the
  // heading only feeds the PDF outline), level 2 = section, 3+ = Markdown.
  show heading.where(level: 1): it => none
  show heading.where(level: 2): it => block(
    above: 1.25em,
    below: 0.6em,
    sticky: true,
    text(font: hf, size: L.sectionSize * 1pt, weight: "bold", it.body),
  )
  // Markdown `#` is rare, so `##` gets the size of a section heading and `###`
  // still stands out from bold body text.
  let md-h2 = calc.max(L.sectionSize, c.fontSize * 1.2) * 1pt
  show heading: it => if it.level >= 3 {
    let size = if it.level == 3 { md-h2 * 1.2 } else if it.level == 4 { md-h2 } else if it.level == 5 {
      c.fontSize * 1.1pt
    } else { c.fontSize * 1pt }
    block(
      above: if it.level <= 4 { 1.25em } else { 1.1em },
      below: if it.level <= 4 { 0.6em } else { 0.55em },
      sticky: true,
      text(font: hf, size: size, weight: "bold", it.body),
    )
  } else { it }

  let top = if has-header-image { calc.max(L.marginTop, 3) } else { L.marginTop }
  let rule = L.at("headerRule", default: L.headerStyle == "split")
  let header-body = if L.headerStyle == "center" {
    if has-header-image {
      align(center, image(c.headerImage, height: calc.max(0.8, top - 1.7) * 1cm))
    } else {
      // Several lines are allowed ("\n" in the header text).
      align(center, text(font: hf, size: 0.85em, fill: if rule { black } else { luma(70) }, par(
        justify: false,
        leading: 0.4em,
        c.headerText.split("\n").join(linebreak()),
      )))
    }
  } else if L.headerStyle == "split" {
    set text(size: 0.9em)
    grid(
      columns: (1fr, auto),
      align: (left + bottom, right + bottom),
      column-gutter: 1em,
      c.headerText.split("\n").join(linebreak()),
      (c.date, c.location).filter(x => x != "").join(", "),
    )
  } else { none }
  let header = if header-body != none and rule {
    header-body
    v(-0.55em)
    line(length: 100%, stroke: 0.4pt)
  } else { header-body }

  let footer = context {
    set text(size: 0.9em)
    let n = counter(page).display()
    let label = footer-label(L, lb, current-problem())
    let label = if label == none { [] } else if L.footerItalic { emph(label) } else { label }
    if L.footerStyle == "alternate" {
      if calc.odd(here().page()) { label; h(1fr); n } else { n; h(1fr); label }
    } else if L.footerStyle == "outer" {
      label; h(1fr); n
    } else if L.footerStyle == "page-of" {
      align(center, (lb.page)(n, counter(page).final().first()))
    } else {
      align(center, n)
    }
  }

  set page(
    paper: c.paper,
    margin: (x: L.marginX * 1cm, top: top * 1cm, bottom: L.marginBottom * 1cm),
    header: header,
    footer: footer,
    header-ascent: if L.headerStyle == "split" { 30% } else { 25% },
  )

  if c.cover { cover-page(c, lb, hf) }
  if c.front != none { front-page(c, hf) }

  // Problems marked `skip` (preview of a single problem) only appear on the cover.
  let shown = c.problems.filter(p => not p.at("skip", default: false))
  for (i, p) in shown.enumerate() {
    if i > 0 or c.cover or c.front != none {
      pagebreak(weak: true)
      if c.oddPageStart { context if calc.even(here().page()) { blank-page(L, lb, hf) } }
    }
    [#metadata(p) <icpc-problem>]
    heading(level: 1, outlined: true, bookmarked: true)[#p.letter. #p.title]
    problem(p, c, lb, L, hf)
  }
}

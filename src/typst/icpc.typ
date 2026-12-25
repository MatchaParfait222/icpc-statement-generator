// ICPC-style problem set template.
//   style "modern":  NWERC / BAPC / ICPC Asia (Kattis problemtools) look
//   style "classic": NEERC / Petrozavodsk (olymp.sty) look

// CJK fonts are only loaded (and listed) when the document needs them.
#let cjk = sys.inputs.at("cjk", default: "1") == "1"
// "ICPC Serif/Sans/Kai SC" are GB2312 subsets of Source Han Serif / Source Han
// Sans / LXGW WenKai, renamed as the SIL OFL requires for modified versions.
#let cjk-serif = "ICPC Serif SC"
#let cjk-sans = "ICPC Sans SC"
#let cjk-kai = "ICPC Kai SC"
#let serif = ("Latin Modern Roman",) + if cjk { (cjk-serif,) } else { () }
#let sans = ("Latin Modern Sans",) + if cjk { (cjk-sans,) } else { () }
#let mono = ("Latin Modern Mono",) + if cjk { (cjk-sans,) } else { () }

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
#let math-font = ("Latin Modern Math",)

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

// ---------------------------------------------------------------- samples ---

#let interaction-table(rows, lb, header-left, header-right, title: none, frame: 0.6pt) = {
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

#let modern-sample(i, sm, lb, interactive) = {
  let head(body) = text(weight: "bold", size: 1.1em, body)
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

#let classic-samples(p, lb, c) = {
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

#let modern-problem(p, c, lb) = {
  let lines = limit-lines(p, c, lb)
  block(below: 1.7em, width: 100%, grid(
    columns: (1fr, auto),
    column-gutter: 1em,
    align: (left + bottom, right + bottom),
    text(font: sans, size: 1.75em, weight: "bold", {
      box(p.letter)
      h(0.9em)
      p.title
    }),
    text(font: sans, size: 0.85em, stack(spacing: 0.45em, ..lines.map(((k, v)) => align(right)[#k #v]))),
  ))
  problem-body(p, lb, c, () => {
    for (i, sm) in p.samples.enumerate() { modern-sample(i, sm, lb, p.interactive) }
  })
}

#let classic-problem(p, c, lb) = {
  block(below: 1.1em, text(size: 1.45em, weight: "bold")[#lb.problem #p.letter. #p.title])
  let lines = limit-lines(p, c, lb)
  if lines.len() > 0 {
    block(below: 1.5em, grid(
      columns: 2,
      column-gutter: 1.2em,
      row-gutter: 0.55em,
      ..lines.flatten(),
    ))
  }
  problem-body(p, lb, c, () => if p.samples.len() > 0 { classic-samples(p, lb, c) })
}

// ------------------------------------------------------------------ cover ---

// Cover problem list. Up to 13 problems: one centred column (as in most
// regional problem sets); more are split column-major into 2 or 3 columns
// (A–M | N–Z | …) with a smaller font, so 30+ problems still fit the cover.
#let problem-list(problems, font) = {
  let n = problems.len()
  let ncol = if n <= 13 { 1 } else if n <= 30 { 2 } else { 3 }
  let rows = calc.ceil(n / ncol)
  let size = if ncol == 1 { 1.1em } else if rows <= 13 { 1.02em } else { 0.95em }
  let gap = if rows <= 13 { 0.6em } else { 0.45em }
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
      column-gutter: if ncol == 2 { 3.2em } else { 2.2em },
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

#let cover-page(c, lb) = page(header: none, footer: none, {
  let title-font = if c.style == "modern" { sans } else { serif }
  set align(center)
  v(1.2cm)
  text(font: title-font, size: 2.6em, weight: if c.style == "modern" { "regular" } else { "bold" }, par(
    justify: false,
    leading: 0.45em,
    c.title,
  ))
  if c.subtitle != "" {
    v(0.4em)
    text(size: 1.25em, emph(c.subtitle))
  }
  let dl = (c.date, c.location).filter(x => x != "")
  if dl.len() > 0 {
    v(0.2em)
    text(size: 1.15em, dl.join("  ·  "))
  }
  v(1fr)
  if c.coverImages.len() > 0 {
    stack(dir: ltr, spacing: 1cm, ..c.coverImages.map(path => box(image(path, height: c.coverImageHeight * 1cm))))
  }
  v(1fr)
  if c.coverProblemList and c.problems.len() > 0 {
    text(font: title-font, size: 1.6em, weight: "bold", lb.problems)
    v(0.2em)
    problem-list(c.problems, title-font)
  }
  v(1.5cm)
})

#let front-page(c) = page(header: none, footer: none, {
  if c.frontTitle != "" {
    align(center, text(font: if c.style == "modern" { sans } else { serif }, size: 1.6em, weight: "bold", c.frontTitle))
    v(0.8em)
  }
  include c.front
})

// ----------------------------------------------------------------- render ---

#let render(c) = {
  let lb = i18n.at(c.lang, default: i18n.en)
  let modern = c.style == "modern"
  let has-header-image = c.headerImage != none

  set document(title: c.title)
  show: unicode-scripts
  show: cjk-emph
  set text(
    font: serif,
    size: c.fontSize * 1pt,
    lang: c.lang,
    region: if c.lang == "zh" { "cn" } else { none },
  )
  set par(justify: true, leading: 0.6em, spacing: 1em)
  show math.equation: set text(font: math-font)
  show raw: set text(font: mono, size: 1.12em)
  show raw.where(block: true): set par(leading: 0.5em, justify: false)
  set list(indent: 0.6em, body-indent: 0.6em)
  set enum(indent: 0.6em, body-indent: 0.6em)
  set table(inset: 5pt)
  set footnote.entry(separator: line(length: 30%, stroke: 0.5pt))
  show link: underline.with(offset: 1.5pt, stroke: 0.4pt)

  // Headings: level 1 = problem title (rendered by the problem functions; the
  // heading only feeds the PDF outline), level 2 = section, 3+ = Markdown.
  show heading.where(level: 1): it => none
  show heading.where(level: 2): it => block(
    above: 1.25em,
    below: 0.6em,
    sticky: true,
    text(font: if modern { sans } else { serif }, size: 1.2em, weight: "bold", it.body),
  )
  show heading: it => if it.level >= 3 {
    block(
      above: 1.1em,
      below: 0.55em,
      sticky: true,
      text(font: if modern { sans } else { serif }, size: if it.level == 3 { 1.1em } else { 1em }, weight: "bold", it.body),
    )
  } else { it }

  let header = if modern {
    context {
      if has-header-image {
        align(center, image(c.headerImage, height: 1.3cm))
      } else {
        align(center, text(font: sans, size: 0.85em, fill: luma(70), c.headerText))
      }
    }
  } else {
    context {
      set text(size: 0.9em)
      grid(
        columns: (1fr, auto),
        align: (left + bottom, right + bottom),
        column-gutter: 1em,
        c.headerText,
        (c.date, c.location).filter(x => x != "").join(", "),
      )
      v(-0.55em)
      line(length: 100%, stroke: 0.4pt)
    }
  }

  let footer = if modern {
    context {
      set text(size: 0.9em)
      let pr = current-problem()
      let label = if pr != none { emph[#lb.problem #pr.letter#lb.sep#pr.title] } else { [] }
      let n = counter(page).display()
      if calc.odd(here().page()) { label; h(1fr); n } else { n; h(1fr); label }
    }
  } else {
    context {
      set text(size: 0.9em)
      align(center, (lb.page)(counter(page).display(), counter(page).final().first()))
    }
  }

  set page(
    paper: c.paper,
    margin: if modern {
      (x: 1.9cm, top: if has-header-image { 3cm } else { 2.3cm }, bottom: 2.2cm)
    } else {
      (x: 2cm, top: 2.5cm, bottom: 2.2cm)
    },
    header: header,
    footer: footer,
    header-ascent: if modern { 25% } else { 30% },
  )

  if c.cover { cover-page(c, lb) }
  if c.front != none { front-page(c) }

  // Problems marked `skip` (preview of a single problem) only appear on the cover.
  let shown = c.problems.filter(p => not p.at("skip", default: false))
  for (i, p) in shown.enumerate() {
    if i > 0 or c.cover or c.front != none {
      pagebreak(weak: true, to: if c.oddPageStart { "odd" } else { none })
    }
    [#metadata(p) <icpc-problem>]
    heading(level: 1, outlined: true, bookmarked: true)[#p.letter. #p.title]
    if modern { modern-problem(p, c, lb) } else { classic-problem(p, c, lb) }
  }
}

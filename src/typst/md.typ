// Helpers used by Typst code generated from Markdown (see src/markdown.ts).
#import "@preview/mitex:0.2.8": mi, mitex

#let md-heading(level, body) = heading(level: level + 2, outlined: false, bookmarked: false, body)

#let md-code(s) = raw(s)

// Code block; Luogu options `line-numbers` and `lines=a-b` (highlighted lines).
#let md-codeblock(s, lang: none, numbers: false, highlight: ()) = {
  let digits = str(s.split("\n").len()).len()
  show raw.line: it => {
    let body = if numbers {
      box(width: (digits * 0.55 + 0.3) * 1em, align(right, text(fill: luma(140), str(it.number))))
      h(0.8em)
      it.body
    } else { it.body }
    if it.number in highlight {
      box(width: 100%, fill: rgb("#fff2b8"), outset: (left: 6pt, right: 6pt, y: 1.6pt), body)
    } else { body }
  }
  block(
    width: 100%,
    inset: (x: 6pt, y: 5pt),
    stroke: 0.5pt + luma(170),
    radius: 1.5pt,
    raw(s, block: true, lang: lang),
  )
}

// Luogu :::info / :::success / :::warning / :::error (always expanded on paper).
#let callout-colors = (
  info: rgb("#2f7dd1"),
  success: rgb("#279a4f"),
  warning: rgb("#d98a00"),
  error: rgb("#d4352b"),
)
#let md-callout(kind, title: none, body) = {
  let c = callout-colors.at(kind, default: luma(110))
  block(
    width: 100%,
    above: 1em,
    below: 1em,
    inset: (left: 10pt, right: 9pt, top: 7pt, bottom: 7pt),
    stroke: (left: 2.6pt + c),
    fill: c.lighten(91%),
    radius: (right: 2pt),
    {
      if title != none {
        block(above: 0pt, below: 0.65em, sticky: true, text(weight: "bold", fill: c.darken(30%), title))
      }
      body
    },
  )
}

// Luogu :::align{center|right|left}
#let md-align(where, body) = {
  set par(justify: false)
  align(where, body)
}

// Luogu :::epigraph[——attribution]
#let md-epigraph(attribution: none, body) = align(right, block(width: 68%, above: 1em, below: 1.3em, {
  set align(left)
  set text(size: 0.95em)
  emph(body)
  if attribution != none {
    v(0.35em, weak: true)
    align(right, attribution)
  }
}))

// Bilibili video (![](bilibili:BV…)): paper can only show a link.
#let md-video(url, id) = box(
  stroke: 0.6pt + luma(150),
  radius: 2pt,
  inset: (x: 5pt, y: 3pt),
  baseline: 25%,
  link(url)[#box(rotate(90deg, polygon.regular(vertices: 3, size: 0.6em, fill: luma(70)))) Bilibili #raw(id)],
)

#let md-rule() = block(above: 1em, below: 1em, align(center, line(length: 60%, stroke: 0.5pt)))

#let md-quote(body) = block(
  inset: (left: 10pt, y: 2pt),
  stroke: (left: 1.5pt + luma(160)),
  body,
)

#let md-image(path, width: auto, height: auto, alt: none, align: center) = {
  let a = if align == "left" { left } else if align == "right" { right } else { center }
  block(width: 100%, above: 0.8em, below: 0.8em, std.align(a, image(path, width: width, height: height, alt: alt)))
}

#let md-image-inline(path, width: auto, height: auto, alt: none) = box(
  baseline: 15%,
  image(path, width: width, height: if height == auto and width == auto { 1.2em } else { height }, alt: alt),
)

#let md-missing-image(name) = box(
  stroke: 0.6pt + red,
  inset: 3pt,
  text(fill: red, size: 0.85em)[missing image: #name],
)

#let md-table(..args) = {
  show table.cell.where(y: 0): set text(weight: "bold")
  align(center, block(above: 0.9em, below: 0.9em, table(
    stroke: 0.5pt,
    inset: (x: 6pt, y: 4pt),
    ..args,
  )))
}

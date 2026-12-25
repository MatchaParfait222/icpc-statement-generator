// Helpers used by Typst code generated from Markdown (see src/markdown.ts).
#import "@preview/mitex:0.2.8": mi, mitex

#let md-heading(level, body) = heading(level: level + 2, outlined: false, bookmarked: false, body)

#let md-code(s) = raw(s)

#let md-codeblock(s, lang: none) = block(
  width: 100%,
  inset: (x: 6pt, y: 5pt),
  stroke: 0.5pt + luma(170),
  radius: 1.5pt,
  raw(s, block: true, lang: lang),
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

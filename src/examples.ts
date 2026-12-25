import type { ContestDoc } from "./types.ts";
import { defaultSettings, newProblem, newSample, uid } from "./types.ts";

const treeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="150" viewBox="0 0 300 150">
<g stroke="#333" stroke-width="2" fill="none">
<line x1="150" y1="30" x2="80" y2="80"/><line x1="150" y1="30" x2="220" y2="80"/>
<line x1="80" y1="80" x2="45" y2="125"/><line x1="80" y1="80" x2="115" y2="125"/>
<line x1="220" y1="80" x2="255" y2="125"/></g>
<g fill="#fff" stroke="#333" stroke-width="2">
<circle cx="150" cy="30" r="16"/><circle cx="80" cy="80" r="16"/><circle cx="220" cy="80" r="16"/>
<circle cx="45" cy="125" r="16"/><circle cx="115" cy="125" r="16"/><circle cx="255" cy="125" r="16"/></g>
<g font-family="serif" font-size="16" text-anchor="middle" dominant-baseline="central" fill="#000">
<text x="150" y="30">1</text><text x="80" y="80">2</text><text x="220" y="80">3</text>
<text x="45" y="125">4</text><text x="115" y="125">5</text><text x="255" y="125">6</text></g></svg>`;

function base64Utf8(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function exampleContest(): ContestDoc {
  const settings = {
    ...defaultSettings(),
    title: "The 2026 ICPC Example Regional Contest",
    subtitle: "Problem Set",
    date: "December 25, 2026",
    location: "Example City",
    headerText: "The 2026 ICPC Example Regional Contest",
    frontMatterTitle: "",
    frontMatter:
      "This problem set contains **4** problems.\n\n" +
      "- For all problems, input is read from *standard input* and output is written to *standard output*.\n" +
      "- Sample inputs and outputs are provided for each problem.\n" +
      "- Unless stated otherwise, a solution in C++ that is within a reasonable constant factor of the intended solution will pass.\n\n" +
      "---\n\n" +
      "Copyright © 2026. This work is licensed under the Creative Commons Attribution-ShareAlike 4.0 International License.",
  };
  return {
    version: 1,
    id: uid(),
    settings,
    images: [{ id: uid(), name: "tree.svg", mime: "image/svg+xml", data: base64Utf8(treeSvg) }],
    problems: [
      newProblem({
        title: "Adding Numbers",
        timeLimit: "1",
        memoryLimit: "1024",
        legend:
          "*Everything starts with a sum.*\n\n" +
          "You are given $n$ integers $a_1, a_2, \\ldots, a_n$. Compute\n\n" +
          "$$\nS = \\sum_{i=1}^{n} a_i \\bmod (10^9 + 7).\n$$\n\n" +
          "Note that the integers may be **negative**; the result must lie in $[0, 10^9 + 7)$.",
        input:
          "The first line contains an integer $T$ ($1 \\le T \\le 10^4$), the number of test cases. The description of the test cases follows.\n\n" +
          "The first line of each test case contains an integer $n$ ($1 \\le n \\le 2 \\cdot 10^5$). " +
          "The second line contains $n$ integers $a_1, \\ldots, a_n$ ($|a_i| \\le 10^{18}$).\n\n" +
          "It is guaranteed that the sum of $n$ over all test cases does not exceed $2 \\cdot 10^5$.",
        output: "For each test case, output a single integer — the value of $S$.",
        samples: [
          newSample({ input: "2\n3\n1 2 3\n2\n-1 -2", output: "6\n1000000004" }),
          newSample({
            input: "1\n1\n1000000007",
            output: "0",
            explanation: "$10^9+7 \\equiv 0 \\pmod{10^9+7}$.",
          }),
        ],
        notes: "In the first test case of the first sample, $1 + 2 + 3 = 6$.",
      }),
      newProblem({
        title: "Binary Tree Walk",
        timeLimit: "2",
        memoryLimit: "512",
        legend:
          "A rooted tree with $n$ vertices is given; vertex $1$ is the root. The figure below shows the tree from the first sample.\n\n" +
          '![A tree](tree.svg "width=40%")\n\n' +
          "A *walk* starts at the root. In each step, you move from the current vertex $u$ to one of its children $v$ and gain $w_v$ points. " +
          "The walk ends at a leaf. The table summarizes the scores of the vertices in the first sample:\n\n" +
          "| Vertex | 1 | 2 | 3 | 4 | 5 | 6 |\n|:--|:-:|:-:|:-:|:-:|:-:|:-:|\n| $w_v$ | 0 | 5 | 2 | 1 | 7 | 10 |\n\n" +
          "Find the maximum possible score of a walk.",
        input:
          "The first line contains an integer $n$ ($2 \\le n \\le 10^6$).\n\n" +
          "The second line contains $n - 1$ integers $p_2, \\ldots, p_n$ ($1 \\le p_i < i$), where $p_i$ is the parent of vertex $i$.\n\n" +
          "The third line contains $n$ integers $w_1, \\ldots, w_n$ ($0 \\le w_i \\le 10^9$).",
        output: "Output one integer — the maximum score.",
        samples: [newSample({ input: "6\n1 1 2 2 3\n0 5 2 1 7 10", output: "12" })],
        notes:
          "The best walk is $1 \\to 2 \\to 5$ with score $5 + 7 = 12$; the walk $1 \\to 3 \\to 6$ also gives $2 + 10 = 12$.\n\n" +
          "A possible implementation of the recursion:\n\n" +
          "```cpp\nlong long best(int u) {\n    long long r = 0;\n    for (int v : child[u]) r = max(r, w[v] + best(v));\n    return r;\n}\n```",
      }),
      newProblem({
        title: "Guess the Number",
        timeLimit: "1",
        memoryLimit: "256",
        interactive: true,
        legend:
          "The jury has chosen a secret integer $x$ ($1 \\le x \\le n$). Your task is to find it using at most $\\lceil \\log_2 n \\rceil + 1$ queries.",
        input: "",
        output: "",
        interaction:
          "First, read one integer $n$ ($1 \\le n \\le 10^9$).\n\n" +
          "To ask a query, print `? y` ($1 \\le y \\le n$). The jury answers with `<` if $x < y$, `>` if $x > y$, and `=` if $x = y$.\n\n" +
          "When you have found $x$, print `! x` and terminate. Do not forget to flush the output after each query.",
        samples: [
          newSample({ interaction: "< 10\n> ? 5\n< >\n> ? 8\n< <\n> ? 7\n< =\n> ! 7" }),
        ],
      }),
      newProblem({
        title: "Dividing Candies",
        timeLimit: "3",
        memoryLimit: "1024",
        legend:
          "Alice and Bob have $n$ bags of candies; the $i$-th bag contains $c_i$ candies. They want to split the bags into two groups such that the difference between the totals is as small as possible.\n\n" +
          "Formally, find a subset $I \\subseteq \\{1, \\ldots, n\\}$ minimizing\n\n" +
          "$$\n\\left| \\sum_{i \\in I} c_i - \\sum_{i \\notin I} c_i \\right|.\n$$",
        input:
          "The first line contains an integer $n$ ($1 \\le n \\le 100$). The second line contains $n$ integers $c_1, \\ldots, c_n$ ($1 \\le c_i \\le 1000$).",
        output: "Output the minimum possible difference.",
        samples: [
          newSample({ input: "4\n1 2 3 4", output: "0" }),
          newSample({ input: "3\n1 1 5", output: "3" }),
        ],
      }),
    ],
  };
}

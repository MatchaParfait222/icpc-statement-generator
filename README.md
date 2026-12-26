# ICPC Statement Generator

在浏览器里把 Markdown 题面排成 **ICPC 风格**的 PDF 题目册。纯静态网站，所有排版都在本地完成（[Typst](https://typst.app) 编译成 WebAssembly 后在浏览器里运行，借助 [typst.ts](https://github.com/Myriad-Dreamin/typst.ts)），不需要安装 LaTeX，也不需要服务器。

**在线使用：** https://matchaparfait222.github.io/icpc-statement-generator/

灵感来自 [CNOI Statement Generator](https://github.com/Mr-Python-in-China/cnoi-statement-generator)（生成 NOI 风格题面），本项目面向 ICPC 赛制，代码是独立编写的。

| Modern 版式 | Classic 版式 | World Finals 版式 | 封面 |
| :-: | :-: | :-: | :-: |
| ![modern](docs/modern.png) | ![classic](docs/classic.png) | ![wf](docs/wf.png) | ![cover](docs/cover.png) |

## 功能

- **三种预设版式 + 从 PDF 导入**
  - **Modern**：ICPC 区域赛 / NWERC / BAPC（Kattis problemtools）风格。无衬线大标题“A　Title”，时空限制在右上角，`Sample Input 1 / Sample Output 1` 样例框，奇偶页交替的页脚“Problem A: Title”，可放页眉 Logo 图片。
  - **Classic**：NEERC / Petrozavodsk（olymp.sty）风格。“Problem A. Title”，`Input file / Output file / Time limit / Memory limit` 表，`standard input | standard output` 样例表，页眉比赛名与日期，页脚“Page N of M”。
  - **World Finals**：ICPC 全球总决赛风格。居中的“Problem A / 标题 / Time limit”，Times 正文、Helvetica 小标题，页脚斜体说明 + 页码，每题从奇数页开始，补的空白页印 “This page is intentionally left blank.”。
  - **从 PDF 导入**：上传任意一份现有题面 PDF，自动识别西文字体（Latin Modern / Times 系）、正文与标题字号、页边距、标题样式、样例样式、页眉（文字，或把 Logo 截成图片）、页眉横线、页脚样式与文字、空白页、标签文字（如 “Input Specification”），一键套用；也可以顺带按 PDF 的题号和标题建好空白题目。PDF 只在浏览器本地读取。
  - 所有版式参数都能在“版式细节”里逐项调整。
- 封面（比赛名、副标题、日期地点、Logo、题目列表）和封面后的说明页（版权、规则等）。
- **Markdown**：GFM 表格、列表、任务列表、脚注、代码块（带高亮）、引用；`$…$` / `$$…$$` LaTeX 公式（由 [MiTeX](https://github.com/mitex-rs/mitex) 转换）。
- 图片：上传，或直接粘贴、拖进编辑框；用 `![](a.png "width=40% right")` 控制尺寸和对齐。
- 表格合并单元格（兼容洛谷 / cnoi 写法）：单元格只写 `^` 表示与上方合并，只写 `<` 表示与左侧合并；表格前的 `::cute-table{tuack}` 行会被识别。
- **从洛谷导入**：洛谷题目页“复制 Markdown”后直接粘贴进题面栏（或左侧“+ 从洛谷导入”，可一次多题），自动拆分成标题、描述、输入/输出格式、样例、提示，洛谷图床图片自动下载。
- 每题从奇数页开始时，补出的空白页默认印 “This page is intentionally left blank.”（中文题面印“本页有意留空。”），可关闭或改字。
- 洛谷扩展语法：`:::info/success/warning/error[标题]{open}` 提示框（可嵌套）、`:::align{center|right}`、`:::epigraph[——出处]`、代码块 `line-numbers lines=2-3`、`![](bilibili:BV…)`（PDF 中显示为链接）。
- 题目多（30 题以上）也能用：封面题目列表自动分成一到三栏；超过 8 题时预览默认只排当前编辑的题，保持流畅，下载 PDF 仍是整本。
- **交互题**：样例写成 `<` / `>` 开头的交互过程，左右两栏交错排版。
- 英文 / 中文标签（Input / 输入格式 等）；中文内容会自动按需加载中文字体（由思源宋体 / 思源黑体 / 霞鹜文楷裁剪而来），中文强调（`*斜体*`）用楷体排版。
- 实时预览，错误会定位到具体题目和字段。
- 自动保存在浏览器（IndexedDB），支持多个文档；JSON 导入导出（图片一起打包）。
- 导出 **Typst 项目 zip**（模板 + 内容 + 字体），可以用 Typst CLI 本地编译、继续修改。
- 生成的 PDF 带书签（每题一个）。

## Markdown 速查

| 写法 | 效果 |
| --- | --- |
| `$a_i \le 10^9$`、`$$\sum_{i=1}^n a_i$$` | 行内 / 独立公式（LaTeX） |
| `![](tree.png "width=40%")` | 图片，可写 `width=` `height=` `left` `right` |
| ```` ```cpp ```` | 代码块 |
| ```` ```typst-render ```` | 原样插入 Typst 代码 |
| 单独一行 `<pagebreak/>` | 强制分页 |
| 表格单元格写 `^` / `<` | 与上方 / 左侧单元格合并 |
| `:::info[标题]` … `:::` | 提示框（还有 `success` `warning` `error`） |
| `:::align{center}` … `:::` | 居中（`right` 右对齐） |
| `:::epigraph[——出处]` … `:::` | 题记 |
| ```` ```cpp line-numbers lines=2-3 ```` | 代码行号与高亮行 |
| `[^1]` + `[^1]: …` | 脚注 |

时间限制、空间限制填纯数字时会按版式自动格式化（`1` → `1s` / `1 second` / `1 秒`，`256` → `256 MB` / `256 megabytes` / `256 MiB`），也可以直接写任意文字。

## 本地开发

需要 Node.js ≥ 22.18。

```bash
npm install
npm run dev          # 开发服务器
npm run build        # 生成 dist/，可部署到任意静态托管
npm run test:typst -- example out.pdf              # 用 Node 编译示例（不经过浏览器）
npm run test:typst -- my-contest.icpc.json out.pdf --style classic --lang zh
```

### 部署

仓库自带 GitHub Actions（`.github/workflows/deploy.yml`）：推送到 `main` 后自动构建并发布到 GitHub Pages（仓库 Settings → Pages → Source 选 “GitHub Actions”）。构建产物使用相对路径，放在任意子路径下都能工作。

## 目录结构

```
src/
  typst/icpc.typ        版式模板（由版式参数驱动：标题、样例、页眉页脚、封面）
  pdfimport/            从 PDF 识别版式（read.ts 用 pdf.js 读几何信息，analyze.ts 推断参数）
  typst/md.typ          Markdown 生成代码用到的辅助函数
  markdown.ts           Markdown → Typst 转换（remark）
  build.ts              比赛数据 → Typst 虚拟文件
  compiler/             Web Worker 里的 typst.ts 编译器、SVG 预览处理
  components/           React 界面
public/
  fonts/                Latin Modern 字体；gyre/ 为 TeX Gyre Termes / Heros / Cursor（Times 系）；bb/ 为黑板粗体 ℝ ℤ ℕ（取自 Fira Math / STIX Two Math）；cjk/ 为裁剪到 GB2312 字符集并改名的中文字体（见 cjk/README.md）
  typst-packages/       自托管的 Typst 包（mitex），不依赖 packages.typst.org
scripts/compile-example.ts  Node 端编译脚本（CI 冒烟测试）
```

## 许可

代码使用 MIT 许可。附带的第三方资源：

- Latin Modern、TeX Gyre 字体：GUST Font License
- ICPC Math BB（Fira Math 与 STIX Two Math 的黑板粗体子集，已改名）：SIL Open Font License 1.1，见 `public/fonts/bb/README.md`
- pdf.js（Mozilla）：Apache License 2.0
- 中文字体子集 ICPC Serif SC / ICPC Sans SC / ICPC Kai SC：分别裁剪自思源宋体、思源黑体（Adobe）和霞鹜文楷（LXGW），按 SIL Open Font License 1.1 的要求改了字体名，详见 `public/fonts/cjk/README.md`
- MiTeX：Apache-2.0
- typst.ts：Apache-2.0

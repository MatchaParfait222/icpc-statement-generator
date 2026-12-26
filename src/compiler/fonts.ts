/** Font files under public/fonts, by group. "lm" is always loaded. */
export const FONT_GROUPS: Record<string, string[]> = {
  lm: [
    "lmroman10-regular.otf",
    "lmroman10-bold.otf",
    "lmroman10-italic.otf",
    "lmroman10-bolditalic.otf",
    "lmsans10-regular.otf",
    "lmsans10-bold.otf",
    "lmsans10-oblique.otf",
    "lmsans10-boldoblique.otf",
    "lmmono10-regular.otf",
    "lmmono10-italic.otf",
    "latinmodern-math.otf",
    "ncm/ICPCMathBB-Regular.otf",
  ],
  // TeX Gyre Termes / Heros / Cursor: Times / Helvetica / Courier clones.
  times: [
    "gyre/texgyretermes-regular.otf",
    "gyre/texgyretermes-bold.otf",
    "gyre/texgyretermes-italic.otf",
    "gyre/texgyretermes-bolditalic.otf",
    "gyre/texgyreheros-regular.otf",
    "gyre/texgyreheros-bold.otf",
    "gyre/texgyreheros-italic.otf",
    "gyre/texgyreheros-bolditalic.otf",
    "gyre/texgyrecursor-regular.otf",
    "gyre/texgyrecursor-bold.otf",
    "gyre/texgyretermes-math.otf",
  ],
  cjk: [
    "cjk/ICPCSerifSC-Regular.otf",
    "cjk/ICPCSerifSC-Bold.otf",
    "cjk/ICPCSansSC-Regular.otf",
    "cjk/ICPCSansSC-Bold.otf",
    "cjk/ICPCKaiSC-Regular.ttf",
  ],
};

export const fontFiles = (groups: string[]): string[] =>
  [...new Set(["lm", ...groups])].flatMap((g) => FONT_GROUPS[g] ?? []);

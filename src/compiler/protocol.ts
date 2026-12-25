export interface CompileJob {
  id: number;
  format: "svg" | "pdf";
  sources: Record<string, string>;
  binaries: Record<string, Uint8Array>;
  needsCJK: boolean;
  /** Font groups to load (see fonts.ts). */
  fontGroups?: string[];
}

export interface Diagnostic {
  severity: string;
  message: string;
  path: string;
  range: string;
}

export type WorkerRequest =
  | { type: "init"; base: string }
  | { type: "compile"; job: CompileJob };

export type WorkerResponse =
  | { type: "ready" }
  | { type: "status"; status: string }
  | { type: "fatal"; message: string }
  | {
      type: "result";
      id: number;
      ok: boolean;
      diagnostics: Diagnostic[];
      svg?: string;
      pdf?: Uint8Array;
    };

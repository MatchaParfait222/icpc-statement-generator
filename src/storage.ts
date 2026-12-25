import { get, set, del } from "idb-keyval";
import { normalizeContest, type ContestDoc } from "./types.ts";

export interface DocMeta {
  id: string;
  title: string;
  updatedAt: number;
  problems: number;
}

const INDEX_KEY = "icpc-docs-index";
const LAST_KEY = "icpc-last-doc";
const docKey = (id: string) => "icpc-doc:" + id;

export async function listDocs(): Promise<DocMeta[]> {
  const idx = ((await get(INDEX_KEY)) as DocMeta[] | undefined) ?? [];
  return [...idx].sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadDoc(id: string): Promise<ContestDoc | null> {
  const raw = await get(docKey(id));
  if (!raw) return null;
  try {
    return normalizeContest(raw);
  } catch {
    return null;
  }
}

export async function saveDoc(doc: ContestDoc): Promise<void> {
  await set(docKey(doc.id), doc);
  const idx = ((await get(INDEX_KEY)) as DocMeta[] | undefined) ?? [];
  const meta: DocMeta = {
    id: doc.id,
    title: doc.settings.title || "未命名比赛",
    updatedAt: Date.now(),
    problems: doc.problems.length,
  };
  await set(INDEX_KEY, [meta, ...idx.filter((m) => m.id !== doc.id)]);
  await set(LAST_KEY, doc.id);
}

export async function deleteDoc(id: string): Promise<void> {
  await del(docKey(id));
  const idx = ((await get(INDEX_KEY)) as DocMeta[] | undefined) ?? [];
  await set(
    INDEX_KEY,
    idx.filter((m) => m.id !== id),
  );
}

export async function lastDocId(): Promise<string | undefined> {
  return (await get(LAST_KEY)) as string | undefined;
}

export function downloadBlob(data: BlobPart, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function safeFilename(s: string): string {
  return (s.trim() || "contest").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 80);
}

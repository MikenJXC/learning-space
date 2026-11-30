type CopyTarget = { id: string; role: string; createdAt: number };

export function freshLibraryCopyTarget(target: CopyTarget, sourceAccountId: string, now = Date.now()) {
  return target.role === "member" && target.id !== sourceAccountId
    && target.createdAt <= now + 5000 && now - target.createdAt <= 24 * 60 * 60 * 1000;
}

// Deterministic IDs make interrupted imports resumable without sharing ownership.
export async function libraryCopyId(kind: string, targetAccountId: string, sourceId: string) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(["learning-library-copy-v1", kind, targetAccountId, sourceId]))));
  digest[6] = (digest[6] & 15) | 80;
  digest[8] = (digest[8] & 63) | 128;
  const hex = Array.from(digest.slice(0, 16), b => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function libraryCopyPages(value: unknown) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 6
    || value.some(p => !Number.isSafeInteger(p) || p < 1 || p > 100000)
    || new Set(value).size !== value.length) throw new Error("页面批次无效，每批最多 6 页");
  return value as number[];
}

export function copiedAssetValues(source: { kind: "slides" | "study"; fileName: string; mimeType: string; size: number }, id: string, chapterId: string, r2Key: string) {
  // Deliberately allowlist content fields. Never spread a source asset: it also
  // contains personal reading positions and timestamps.
  return { id, chapterId, kind: source.kind, fileName: source.fileName, mimeType: source.mimeType, size: source.size, r2Key, createdAt: new Date() };
}

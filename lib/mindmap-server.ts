import { mindMapImages } from "@/db/schema";
import { MAX_SLIDE_IMAGE_BYTES } from "./slide-images";

export function mindMapView(row: typeof mindMapImages.$inferSelect) {
  return { fileName: row.fileName, size: row.size, width: row.width, height: row.height, updatedAt: row.updatedAt,
    url: `/api/mindmaps/${encodeURIComponent(row.assetId)}/image?v=${row.updatedAt}-${row.r2Key.split("/").at(-1)}` };
}

export async function readMindMapBytes(request: Request): Promise<Uint8Array | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_SLIDE_IMAGE_BYTES) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { mindMapImages } from "@/db/schema";
import { json, requireApiUser } from "@/lib/auth";
import { ownedNotebookAsset } from "@/lib/notebook-server";
import { mindMapView, readMindMapBytes } from "@/lib/mindmap-server";
import { slideImageInfo } from "@/lib/slide-images";

type Context = { params: Promise<{ assetId: string }> };
export async function GET(_request: Request, { params }: Context) {
  const auth = await requireApiUser(); if (auth.response) return auth.response;
  const { assetId } = await params;
  if (!await ownedNotebookAsset(auth.user.userId, assetId)) return json({ error: "文件不存在或无权访问" }, 404);
  const [image] = await getDb().select().from(mindMapImages).where(eq(mindMapImages.assetId, assetId)).limit(1);
  return json({ image: image ? mindMapView(image) : null });
}

export async function PUT(request: Request, { params }: Context) {
  const auth = await requireApiUser(request); if (auth.response) return auth.response;
  const { assetId } = await params;
  if (!await ownedNotebookAsset(auth.user.userId, assetId)) return json({ error: "文件不存在或无权访问" }, 404);
  if (!env.BUCKET) return json({ error: "文件存储暂不可用" }, 503);
  let bytes: Uint8Array | null;
  try { bytes = await readMindMapBytes(request); } catch { bytes = null; }
  const info = bytes && slideImageInfo(bytes);
  if (!info) return json({ error: "请选择 PNG 或 JPG 思维导图图片（最多 16 MB）" }, 400);
  let fileName = info.mimeType === "image/png" ? "mindmap.png" : "mindmap.jpg";
  try { const name = decodeURIComponent(request.headers.get("X-File-Name") ?? ""); if (name.trim()) fileName = [...name.replace(/[\u0000-\u001f/\\]/g, "_")].slice(0, 180).join(""); } catch {}
  const db = getDb(), [previous] = await db.select().from(mindMapImages).where(eq(mindMapImages.assetId, assetId)).limit(1);
  const row = { assetId, ...info, fileName, size: bytes!.byteLength, updatedAt: Date.now(), r2Key: `mindmaps/${assetId}/${crypto.randomUUID()}` };
  try {
    await env.BUCKET.put(row.r2Key, bytes!, { httpMetadata: { contentType: row.mimeType } });
    await db.insert(mindMapImages).values(row).onConflictDoUpdate({ target: mindMapImages.assetId, set: row });
  } catch {
    await env.BUCKET.delete(row.r2Key).catch(() => {});
    return json({ error: "思维导图保存失败，请重试" }, 503);
  }
  if (previous) await env.BUCKET.delete(previous.r2Key).catch(() => {});
  return json({ image: mindMapView(row) });
}

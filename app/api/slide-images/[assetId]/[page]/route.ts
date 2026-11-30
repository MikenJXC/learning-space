import { env } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { slideImages } from "@/db/schema";
import { json, requireApiUser } from "@/lib/auth";
import { ownedPptx, slideImageView, slidePage } from "@/lib/slide-image-storage";
import { MAX_SLIDE_IMAGE_BYTES, slideImageInfo } from "@/lib/slide-images";

type Context = { params: Promise<{ assetId: string; page: string }> };
async function authorize(request: Request, context: Context) {
  const auth = await requireApiUser(request);
  if (auth.response) return { response: auth.response };
  const { assetId, page: value } = await context.params;
  const page = slidePage(value);
  if (!page) return { response: json({ error: "页码无效" }, 400) };
  if (!await ownedPptx(assetId, auth.user.userId)) return { response: json({ error: "文件不存在或无权访问" }, 404) };
  if (!env.BUCKET) return { response: json({ error: "文件存储暂不可用" }, 503) };
  return { assetId, page, bucket: env.BUCKET };
}

export async function GET(request: Request, context: Context) {
  const auth = await authorize(request, context);
  if (auth.response) return auth.response;
  const [image] = await getDb().select().from(slideImages).where(and(eq(slideImages.assetId, auth.assetId!), eq(slideImages.page, auth.page!))).limit(1);
  const object = image && await auth.bucket!.get(image.r2Key);
  if (!object) return json({ error: "页面截图不存在" }, 404);
  return new Response(object.body, { headers: { "Content-Type": image.mimeType, "Content-Length": String(object.size),
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": "inline" } });
}

// Stream-limit the whole multipart body as well as the individual image.
async function imageUpload(request: Request) {
  if (!request.headers.get("Content-Type")?.startsWith("multipart/form-data;")) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_SLIDE_IMAGE_BYTES + 65536) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  const form = await new Response(body, { headers: { "Content-Type": request.headers.get("Content-Type")! } }).formData();
  const image = form.get("image");
  return image instanceof File && image.size <= MAX_SLIDE_IMAGE_BYTES ? new Uint8Array(await image.arrayBuffer()) : null;
}

export async function PUT(request: Request, context: Context) {
  const auth = await authorize(request, context);
  if (auth.response) return auth.response;
  let bytes: Uint8Array | null;
  try { bytes = await imageUpload(request); } catch { bytes = null; }
  const info = bytes && slideImageInfo(bytes);
  if (!info) return json({ error: "请选择完整的 PNG 或 JPG 页面图片（最多 16 MB）" }, 400);
  const db = getDb();
  const condition = and(eq(slideImages.assetId, auth.assetId!), eq(slideImages.page, auth.page!));
  const [previous] = await db.select().from(slideImages).where(condition).limit(1);
  const row = { assetId: auth.assetId!, page: auth.page!, ...info, updatedAt: Date.now(),
    r2Key: `slide-images/${auth.assetId}/${auth.page}/${crypto.randomUUID()}` };
  try {
    await auth.bucket!.put(row.r2Key, bytes!, { httpMetadata: { contentType: info.mimeType } });
    await db.insert(slideImages).values(row).onConflictDoUpdate({ target: [slideImages.assetId, slideImages.page], set: row });
  } catch {
    await auth.bucket!.delete(row.r2Key).catch(() => {});
    return json({ error: "页面截图保存失败，请重试" }, 503);
  }
  if (previous) await auth.bucket!.delete(previous.r2Key).catch(() => {});
  return json({ image: slideImageView(row) });
}

export async function DELETE(request: Request, context: Context) {
  const auth = await authorize(request, context);
  if (auth.response) return auth.response;
  const db = getDb();
  // Delete/return atomically so a concurrent replacement's R2 object is never removed.
  const removed = await db.delete(slideImages).where(and(eq(slideImages.assetId, auth.assetId!), eq(slideImages.page, auth.page!))).returning();
  if (removed[0]) await auth.bucket!.delete(removed[0].r2Key).catch(() => {});
  return json({ deleted: auth.page });
}

import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { mindMapImages } from "@/db/schema";
import { json, requireApiUser } from "@/lib/auth";
import { ownedNotebookAsset } from "@/lib/notebook-server";

export async function GET(request: Request, { params }: { params: Promise<{ assetId: string }> }) {
  const auth = await requireApiUser(); if (auth.response) return auth.response;
  const { assetId } = await params;
  if (!await ownedNotebookAsset(auth.user.userId, assetId)) return json({ error: "文件不存在或无权访问" }, 404);
  if (!env.BUCKET) return json({ error: "文件存储暂不可用" }, 503);
  const [image] = await getDb().select().from(mindMapImages).where(eq(mindMapImages.assetId, assetId)).limit(1);
  const object = image && await env.BUCKET.get(image.r2Key);
  if (!object) return json({ error: "思维导图图片不存在" }, 404);
  return new Response(object.body, { headers: { "Content-Type": image.mimeType, "Content-Length": String(object.size),
    "Content-Disposition": `${new URL(request.url).searchParams.get("download") === "1" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(image.fileName)}`,
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}

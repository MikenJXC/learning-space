import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { assets, chapters, courses, notebooks } from "@/db/schema";

export async function ownedNotebookAsset(accountId: string, assetId: string) {
  if (!assetId || assetId.length > 64) return null;
  const result = await getDb().select({ id: assets.id, chapterId: assets.chapterId }).from(assets).innerJoin(chapters, eq(chapters.id, assets.chapterId)).innerJoin(courses, eq(courses.id, chapters.courseId)).where(and(eq(assets.id, assetId), eq(courses.ownerId, accountId), isNull(courses.deletedAt))).limit(1);
  return result[0] ?? null;
}
export async function findNotebook(accountId: string, assetId: string) {
  return (await getDb().select().from(notebooks).where(and(eq(notebooks.accountId, accountId), eq(notebooks.anchorAssetId, assetId))).limit(1))[0] ?? null;
}
export async function ensureNotebook(accountId: string, assetId: string) {
  await getDb().insert(notebooks).values({ id: crypto.randomUUID(), accountId, anchorAssetId: assetId, updatedAt: Date.now() }).onConflictDoNothing();
  return (await findNotebook(accountId, assetId))!;
}
export async function notebookBody(request: Request) {
  const text = await request.text();
  if (text.length > 150000) throw new Error("笔记内容过长");
  const value = JSON.parse(text);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("笔记请求无效");
  return value as Record<string, unknown>;
}

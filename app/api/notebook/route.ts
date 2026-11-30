import { eq, and, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { notebooks } from "@/db/schema";
import { json, requireApiUser } from "@/lib/auth";
import { findNotebook, notebookBody, ownedNotebookAsset } from "@/lib/notebook-server";
export async function GET(request: Request) {
  const auth = await requireApiUser(); if (auth.response) return auth.response;
  const anchorAssetId = new URL(request.url).searchParams.get("anchorAssetId") ?? "";
  if (!await ownedNotebookAsset(auth.user.userId, anchorAssetId)) return json({ error: "文件不存在" }, 404);
  const notebook = await findNotebook(auth.user.userId, anchorAssetId);
  return json({ notebook: notebook ? { id: notebook.id, body: notebook.body, version: notebook.version, updatedAt: notebook.updatedAt } : null });
}

export async function PUT(request: Request) {
  const auth = await requireApiUser(request); if (auth.response) return auth.response;
  let body; try { body = await notebookBody(request); } catch { return json({ error: "笔记请求无效" }, 400); }
  const { anchorAssetId, body: content, version } = body;
  if (typeof anchorAssetId !== "string" || typeof content !== "string" || content.length > 100000 || !Number.isSafeInteger(version) || Number(version) < 0) return json({ error: "笔记请求无效" }, 400);
  if (!await ownedNotebookAsset(auth.user.userId, anchorAssetId)) return json({ error: "文件不存在" }, 404);
  const db = getDb(), now = Date.now();
  if (version === 0) {
    const inserted = await db.insert(notebooks).values({ id: crypto.randomUUID(), accountId: auth.user.userId, anchorAssetId, body: content, updatedAt: now }).onConflictDoNothing().returning();
    if (inserted[0]) return json({ version: inserted[0].version, updatedAt: now });
  } else {
    const changed = await db.update(notebooks).set({ body: content, version: sql`${notebooks.version} + 1`, updatedAt: now }).where(and(eq(notebooks.accountId, auth.user.userId), eq(notebooks.anchorAssetId, anchorAssetId), eq(notebooks.version, Number(version)))).returning();
    if (changed[0]) return json({ version: changed[0].version, updatedAt: now });
  }
  return json({ error: "笔记已在其他窗口更新，请先保留草稿再重新载入" }, 409);
}

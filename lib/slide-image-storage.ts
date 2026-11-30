import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { assets, chapters, courses, slideImages } from "@/db/schema";

export async function ownedPptx(assetId: string, ownerId: string) {
  const rows = await getDb().select({ asset: assets }).from(assets)
    .innerJoin(chapters, eq(assets.chapterId, chapters.id))
    .innerJoin(courses, and(eq(chapters.courseId, courses.id), eq(courses.ownerId, ownerId), isNull(courses.deletedAt)))
    .where(eq(assets.id, assetId)).limit(1);
  const asset = rows[0]?.asset;
  return asset?.fileName.toLowerCase().endsWith(".pptx") ? asset : null;
}

export function slideImageView(row: typeof slideImages.$inferSelect) {
  return { page: row.page, width: row.width, height: row.height, updatedAt: row.updatedAt,
    url: `/api/slide-images/${encodeURIComponent(row.assetId)}/${row.page}?v=${row.updatedAt}` };
}

export function slidePage(value: string) {
  const page = Number(value);
  return /^[1-9]\d{0,4}$/.test(value) && Number.isSafeInteger(page) ? page : null;
}

import { env } from "cloudflare:workers";
import { createHash } from "node:crypto";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, assets, chapters, courses, mindMapImages, slideImages } from "@/db/schema";
import { authBody, json, requireApiUser } from "@/lib/auth";
import { copiedAssetValues, freshLibraryCopyTarget, libraryCopyId, libraryCopyPages } from "@/lib/library-copy";

// Owner-operated content import for a newly created member. The only writable
// tables are courses, chapters, assets, slide_images and mind_map_images.
// Notes, annotations, progress, effort and achievements are never imported.
export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.response) return auth.response;
  if (auth.user.role !== "owner") return json({ error: "仅管理员可以复制自己的课程资料" }, 403);
  const sourceAccountId = auth.user.userId;
  const bucket = env.BUCKET;
  if (!bucket) return json({ error: "文件存储暂不可用" }, 503);
  let body: Record<string, unknown>;
  try { body = await authBody(request); } catch { return json({ error: "复制请求无效" }, 400); }
  const targetId = typeof body.targetAccountId === "string" ? body.targetAccountId : "";
  if (!targetId || targetId.length > 64) return json({ error: "新账号无效" }, 400);
  const db = getDb();
  const [target] = await db.select({ id: accounts.id, role: accounts.role, createdAt: accounts.createdAt }).from(accounts).where(eq(accounts.id, targetId)).limit(1);
  if (!target || !freshLibraryCopyTarget(target, sourceAccountId)) return json({ error: "只能复制到 24 小时内创建的独立普通账号" }, 409);
  const sourceId = typeof body.sourceId === "string" ? body.sourceId : "";

  const copyObject = async (sourceKey: string, destinationKey: string) => {
    if (sourceKey === destinationKey) throw new Error("文件副本不能共用存储对象");
    const object = await bucket.get(sourceKey);
    if (!object) throw new Error("原始文件不存在");
    let md5 = /^[a-f0-9]{32}$/i.test(object.etag) ? object.etag : undefined;
    let value: ReadableStream | ArrayBuffer = object.body;
    if (!md5) {
      if (object.size > 32 * 1024 * 1024) throw new Error("大文件校验方式暂不受支持");
      const bytes = await object.arrayBuffer();
      value = bytes;
      md5 = createHash("md5").update(new Uint8Array(bytes)).digest("hex");
    }
    const existing = await bucket.head(destinationKey);
    if (existing) {
      // Resume checks do not consume the source stream. Release it before
      // processing another page so repeated batches cannot exhaust R2 slots.
      if (!object.bodyUsed) await object.body.cancel();
      if (existing.size !== object.size || existing.etag !== md5) throw new Error("目标副本内容已变化，已保留目标数据");
      return { size: existing.size, integrity: "md5-verified", skipped: true };
    }
    const saved = await bucket.put(destinationKey, value, { httpMetadata: object.httpMetadata, md5 });
    if (!saved || saved.size !== object.size || saved.etag !== md5) throw new Error("文件副本校验失败");
    return { size: saved.size, integrity: "md5-verified", skipped: false };
  };

  async function sourceAsset() {
    const [row] = await db.select({ asset: assets, chapter: chapters, course: courses }).from(assets)
      .innerJoin(chapters, eq(chapters.id, assets.chapterId)).innerJoin(courses, eq(courses.id, chapters.courseId))
      .where(and(eq(assets.id, sourceId), eq(courses.ownerId, sourceAccountId), isNull(courses.deletedAt))).limit(1);
    return row;
  }

  try {
    if (body.action === "course") {
      const [source] = await db.select().from(courses).where(and(eq(courses.id, sourceId), eq(courses.ownerId, sourceAccountId), isNull(courses.deletedAt))).limit(1);
      if (!source) return json({ error: "原课程不存在或无权访问" }, 404);
      const id = await libraryCopyId("course", target.id, source.id);
      const existing = await db.select().from(courses).where(and(eq(courses.ownerId, target.id), eq(courses.name, source.name))).limit(1);
      if (existing[0] && (existing[0].id !== id || existing[0].deletedAt)) return json({ error: "目标账号已有独立同名课程，已保留目标数据" }, 409);
      await db.insert(courses).values({ id, ownerId: target.id, name: source.name, progressBasis: "slides", createdAt: new Date() }).onConflictDoNothing({ target: courses.id });
      return json({ id });
    }
    if (body.action === "chapter") {
      const [source] = await db.select({ chapter: chapters, course: courses }).from(chapters).innerJoin(courses, eq(courses.id, chapters.courseId))
        .where(and(eq(chapters.id, sourceId), eq(courses.ownerId, sourceAccountId), isNull(courses.deletedAt))).limit(1);
      if (!source) return json({ error: "原章节不存在或无权访问" }, 404);
      const courseId = await libraryCopyId("course", target.id, source.course.id);
      const [parent] = await db.select({ id: courses.id }).from(courses).where(and(eq(courses.id, courseId), eq(courses.ownerId, target.id), isNull(courses.deletedAt))).limit(1);
      if (!parent) return json({ error: "请先复制课程" }, 409);
      const id = await libraryCopyId("chapter", target.id, source.chapter.id);
      await db.insert(chapters).values({ id, courseId, chapterNumber: source.chapter.chapterNumber, createdAt: new Date() }).onConflictDoNothing({ target: chapters.id });
      return json({ id, courseId });
    }
    if (body.action === "asset" || body.action === "images" || body.action === "mindmap") {
      const source = await sourceAsset();
      if (!source) return json({ error: "原资料不存在或无权访问" }, 404);
      const id = await libraryCopyId("asset", target.id, source.asset.id);
      const chapterId = await libraryCopyId("chapter", target.id, source.chapter.id);
      const courseId = await libraryCopyId("course", target.id, source.course.id);
      const [parent] = await db.select({ id: chapters.id }).from(chapters).innerJoin(courses, eq(courses.id, chapters.courseId))
        .where(and(eq(chapters.id, chapterId), eq(courses.id, courseId), eq(courses.ownerId, target.id), isNull(courses.deletedAt))).limit(1);
      if (!parent) return json({ error: "请先复制章节" }, 409);
      const [existing] = await db.select().from(assets).where(eq(assets.id, id)).limit(1);
      if (existing && (existing.chapterId !== chapterId || existing.readingPage !== null || existing.readingTotal !== null || existing.readingUpdatedAt !== null)) return json({ error: "目标资料已有学习记录，已保留目标数据" }, 409);
      if (body.action === "asset") {
        const r2Key = `${target.id}/${courseId}/${chapterId}/${source.asset.kind}/${id}-${source.asset.fileName}`;
        if (existing && (existing.r2Key !== r2Key || existing.fileName !== source.asset.fileName || existing.size !== source.asset.size || existing.kind !== source.asset.kind)) return json({ error: "目标资料已变化，已保留目标数据" }, 409);
        const result = await copyObject(source.asset.r2Key, r2Key);
        await db.insert(assets).values(copiedAssetValues(source.asset, id, chapterId, r2Key)).onConflictDoNothing({ target: assets.id });
        return json({ id, ...result });
      }
      if (!existing) return json({ error: "请先复制原始文件" }, 409);
      if (body.action === "images") {
        let pages: number[];
        try { pages = libraryCopyPages(body.pages); } catch { return json({ error: "截图批次无效" }, 400); }
        const originals = await db.select().from(slideImages).where(and(eq(slideImages.assetId, source.asset.id), inArray(slideImages.page, pages)));
        if (originals.length !== pages.length) return json({ error: "部分原页面图不存在" }, 404);
        const saved = [];
        for (const image of originals) {
          const keyId = await libraryCopyId("slide-image", target.id, `${source.asset.id}:${image.page}:${image.r2Key}`);
          const r2Key = `slide-images/${id}/${image.page}/${keyId}`;
          const [old] = await db.select().from(slideImages).where(and(eq(slideImages.assetId, id), eq(slideImages.page, image.page))).limit(1);
          if (old && old.r2Key !== r2Key) return json({ error: "目标页面图已变化，已保留目标数据" }, 409);
          const result = await copyObject(image.r2Key, r2Key);
          await db.insert(slideImages).values({ assetId: id, page: image.page, r2Key, mimeType: image.mimeType, width: image.width, height: image.height, updatedAt: Date.now() }).onConflictDoNothing();
          saved.push({ page: image.page, ...result });
        }
        return json({ id, images: saved });
      }
      const [image] = await db.select().from(mindMapImages).where(eq(mindMapImages.assetId, source.asset.id)).limit(1);
      if (!image) return json({ id, image: null });
      const keyId = await libraryCopyId("mindmap", target.id, `${source.asset.id}:${image.r2Key}`);
      const r2Key = `mindmaps/${id}/${keyId}`;
      const [old] = await db.select().from(mindMapImages).where(eq(mindMapImages.assetId, id)).limit(1);
      if (old && old.r2Key !== r2Key) return json({ error: "目标思维导图已变化，已保留目标数据" }, 409);
      const result = await copyObject(image.r2Key, r2Key);
      await db.insert(mindMapImages).values({ assetId: id, r2Key, fileName: image.fileName, mimeType: image.mimeType, size: image.size, width: image.width, height: image.height, updatedAt: Date.now() }).onConflictDoNothing();
      return json({ id, ...result });
    }
    if (body.action === "verify") {
      const [counts] = await db.select({
        courses: sql<number>`(select count(*) from courses where owner_id=${target.id} and deleted_at is null)`,
        chapters: sql<number>`(select count(*) from chapters h join courses c on c.id=h.course_id where c.owner_id=${target.id})`,
        assets: sql<number>`(select count(*) from assets a join chapters h on h.id=a.chapter_id join courses c on c.id=h.course_id where c.owner_id=${target.id})`,
        previewImages: sql<number>`(select count(*) from slide_images i join assets a on a.id=i.asset_id join chapters h on h.id=a.chapter_id join courses c on c.id=h.course_id where c.owner_id=${target.id})`,
        mindmaps: sql<number>`(select count(*) from mind_map_images i join assets a on a.id=i.asset_id join chapters h on h.id=a.chapter_id join courses c on c.id=h.course_id where c.owner_id=${target.id})`,
        progressRecords: sql<number>`(select count(*) from assets a join chapters h on h.id=a.chapter_id join courses c on c.id=h.course_id where c.owner_id=${target.id} and (a.reading_page is not null or a.reading_total is not null or a.reading_updated_at is not null))`,
        notebooks: sql<number>`(select count(*) from notebooks where account_id=${target.id})`,
        annotations: sql<number>`(select count(*) from annotations a join notebooks n on n.id=a.notebook_id where n.account_id=${target.id})`,
        sessions: sql<number>`(select count(*) from study_sessions where account_id=${target.id})`,
        ticks: sql<number>`(select count(*) from study_ticks where account_id=${target.id})`,
        achievements: sql<number>`(select count(*) from achievement_unlocks where account_id=${target.id})`,
      }).from(accounts).where(eq(accounts.id, target.id));
      return json({ targetAccountId: target.id, counts });
    }
    return json({ error: "复制操作无效" }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "资料复制失败，请重试" }, 503);
  }
}

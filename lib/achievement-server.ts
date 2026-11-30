import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { assets, chapters, courses, notebooks, studyTicks } from "@/db/schema";
import { habitMetrics, type AchievementMetrics } from "./achievements";

// Lifetime aggregates never depend on the dashboard's 7/30/90-day filter.
export async function achievementMetrics(accountId: string, offset: number): Promise<AchievementMetrics> {
  const db = getDb(), owned = and(eq(courses.ownerId, accountId), isNull(courses.deletedAt));
  const date = sql<string>`strftime('%Y-%m-%d', (${studyTicks.bucketStart} + ${offset * 60000}) / 1000, 'unixepoch')`;
  const validSessions = db.select({ id: studyTicks.sessionId }).from(studyTicks).where(eq(studyTicks.accountId, accountId)).groupBy(studyTicks.sessionId).having(sql`sum(${studyTicks.activeMs}) >= 10000`).as("valid_sessions");
  const exploredCourses = db.select({ id: studyTicks.courseId }).from(studyTicks).where(eq(studyTicks.accountId, accountId)).groupBy(studyTicks.courseId).having(sql`sum(${studyTicks.activeMs}) >= 60000`).as("explored_courses");
  const [daily, sessionCount, exploredCount, courseRows, chapterRows, assetRows, noteCount] = await Promise.all([
    db.select({ date, activeMs: sql<number>`sum(${studyTicks.activeMs})` }).from(studyTicks).where(eq(studyTicks.accountId, accountId)).groupBy(date),
    db.select({ count: sql<number>`count(*)` }).from(validSessions),
    db.select({ count: sql<number>`count(*)` }).from(exploredCourses),
    db.select({ id: courses.id, basis: courses.progressBasis }).from(courses).where(owned),
    db.select({ id: chapters.id, courseId: chapters.courseId }).from(chapters).innerJoin(courses, eq(courses.id, chapters.courseId)).where(and(owned, sql`${chapters.chapterNumber} > 0`)),
    db.select({ chapterId: assets.chapterId, kind: assets.kind, page: assets.readingPage, total: assets.readingTotal, updatedAt: assets.readingUpdatedAt }).from(assets).innerJoin(chapters, eq(chapters.id, assets.chapterId)).innerJoin(courses, eq(courses.id, chapters.courseId)).where(and(owned, sql`${chapters.chapterNumber} > 0`)),
    db.select({ count: sql<number>`count(*)` }).from(notebooks).innerJoin(assets, eq(assets.id, notebooks.anchorAssetId)).innerJoin(chapters, eq(chapters.id, assets.chapterId)).innerJoin(courses, eq(courses.id, chapters.courseId)).where(and(owned, eq(notebooks.accountId, accountId), sql`length(trim(${notebooks.body})) >= 80`)),
  ]);
  let finishedChapters = 0, completedCourses = 0;
  for (const course of courseRows) {
    const courseChapters = chapterRows.filter(ch => ch.courseId === course.id);
    let finished = 0;
    for (const chapter of courseChapters) {
      const latest = assetRows.filter(a => a.chapterId === chapter.id && a.kind === course.basis && a.updatedAt)
        .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))[0];
      if (latest?.total && latest.page && latest.page >= latest.total) finished++;
    }
    finishedChapters += finished;
    if (courseChapters.length && finished === courseChapters.length) completedCourses++;
  }
  return { ...habitMetrics(daily), sessions: sessionCount[0]?.count ?? 0, exploredCourses: exploredCount[0]?.count ?? 0,
    notes: noteCount[0]?.count ?? 0, finishedChapters, completedCourses };
}

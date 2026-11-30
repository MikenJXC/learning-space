import { and, asc, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { assets, chapters, courses, studySessions, studyTicks, studySpans } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { EFFORT_IDLE_MS, EFFORT_MIN_SESSION_MS, effortRangeStart, validEffortTicks, type EffortSummary } from "@/lib/study-effort";
import { validStudySpans } from "@/lib/effort-timeline";

const noCache = { "Cache-Control": "private, no-store" };
function answer(data: unknown, status = 200) { return Response.json(data, { status, headers: noCache }); }

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.response) return auth.response;
  try {
    const raw = await request.text();
    if (raw.length > 24000) return answer({ error: "学习记录无效" }, 400);
    let body;
    try { body = JSON.parse(raw); } catch { return answer({ error: "学习记录无效" }, 400); }
    if (!body || typeof body !== "object") return answer({ error: "学习记录无效" }, 400);
    const now = Date.now();
    const ticks = Array.isArray(body.ticks) && !body.ticks.length ? [] : validEffortTicks(body.ticks, now);
    const spans = body.spans === undefined ? [] : validStudySpans(body.spans, now);
    if (typeof body.sessionId !== "string" || !/^[a-f0-9-]{36}$/i.test(body.sessionId) || !ticks || !spans || (!ticks.length && !spans.length)) return answer({ error: "学习记录无效", serverNow: now }, 400);
    const db = getDb();
    const owned = await db.select({ id: assets.id, courseId: courses.id, courseName: courses.name, chapterNumber: chapters.chapterNumber }).from(assets)
      .innerJoin(chapters, eq(chapters.id, assets.chapterId)).innerJoin(courses, eq(courses.id, chapters.courseId))
      .where(and(eq(courses.ownerId, auth.user.userId), isNull(courses.deletedAt), inArray(assets.id, [...new Set([...ticks, ...spans].map(t => t.assetId))])));
    const lesson = owned[0];
    if (!lesson || [...ticks, ...spans].some(t => !owned.some(a => a.id === t.assetId)) || owned.some(a => a.courseId !== lesson.courseId || a.chapterNumber !== lesson.chapterNumber)) return answer({ error: "文件不存在" }, 404);
    const existing = await db.select().from(studySessions).where(eq(studySessions.id, body.sessionId)).limit(1);
    if (existing[0] && (existing[0].accountId !== auth.user.userId || existing[0].courseId !== lesson.courseId || existing[0].chapterNumber !== lesson.chapterNumber)) return answer({ error: "学习记录无效" }, 400);
    // One account owns one row per wall-clock slot. Repeated requests and
    // simultaneous tabs merge by MAX rather than adding duplicate time.
    await db.batch([
      db.insert(studySessions).values({ id: body.sessionId, accountId: auth.user.userId, courseId: lesson.courseId, courseName: lesson.courseName, chapterNumber: lesson.chapterNumber, startedAt: Math.min(...ticks.map(t => t.bucketStart), ...spans.map(s => s.firstAt)) }).onConflictDoNothing(),
      ...ticks.map(tick => {
        const sameSession = sql`${studyTicks.sessionId} = excluded.session_id`;
        const larger = sql`excluded.active_ms > ${studyTicks.activeMs}`;
        return db.insert(studyTicks).values({ ...tick, accountId: auth.user.userId, sessionId: body.sessionId, courseId: lesson.courseId }).onConflictDoUpdate({
          target: [studyTicks.accountId, studyTicks.bucketStart],
          set: {
            activeMs: sql`max(${studyTicks.activeMs}, excluded.active_ms)`,
            // Attribute a shared slot to its dominant session, while never
            // counting simultaneous windows/devices twice.
            sessionId: sql`case when ${larger} then excluded.session_id else ${studyTicks.sessionId} end`,
            courseId: sql`case when ${larger} then excluded.course_id else ${studyTicks.courseId} end`,
            assetId: sql`case when ${larger} then excluded.asset_id else ${studyTicks.assetId} end`,
            firstAt: sql`case when ${sameSession} then min(${studyTicks.firstAt}, excluded.first_at) when ${larger} then excluded.first_at else ${studyTicks.firstAt} end`,
            lastAt: sql`case when ${sameSession} then max(${studyTicks.lastAt}, excluded.last_at) when ${larger} then excluded.last_at else ${studyTicks.lastAt} end`,
          },
        });
      }),
      ...spans.map(span => db.insert(studySpans).values({ ...span, accountId: auth.user.userId, sessionId: body.sessionId }).onConflictDoUpdate({
        target: [studySpans.accountId, studySpans.sessionId, studySpans.number],
        set: { lastAt: sql`max(${studySpans.lastAt}, excluded.last_at)` },
        setWhere: and(eq(studySpans.firstAt, span.firstAt), eq(studySpans.assetId, span.assetId)),
      })),
    ]);
    return answer({ saved: true, serverNow: now });
  } catch { return answer({ error: "学习记录保存失败" }, 503); }
}

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.response) return auth.response;
  try {
    const url = new URL(request.url);
    if (url.searchParams.get("clock") === "1") return answer({ serverNow: Date.now() });
    const requestedDays = Number(url.searchParams.get("days") ?? 90);
    const days = [7, 30, 90].includes(requestedDays) ? requestedDays : 90;
    const offset = Number(url.searchParams.get("offset") ?? 480);
    if (!Number.isInteger(offset) || offset < -720 || offset > 840) return answer({ error: "学习记录无效" }, 400);
    const now = Date.now(), since = effortRangeStart(now, days, offset), db = getDb();
    const where = and(eq(studyTicks.accountId, auth.user.userId), gte(studyTicks.bucketStart, since));
    const shiftedSeconds = sql`(${studyTicks.bucketStart} + ${offset * 60000}) / 1000`;
    const date = sql<string>`strftime('%Y-%m-%d', ${shiftedSeconds}, 'unixepoch')`;
    const hour = sql<number>`cast(strftime('%H', ${shiftedSeconds}, 'unixepoch') as integer)`;
    const [daily, hours, courseTotals, totals, validSessions, recent] = await Promise.all([
      db.select({ date, activeMs: sql<number>`sum(${studyTicks.activeMs})` }).from(studyTicks).where(where).groupBy(date).orderBy(asc(date)),
      db.select({ hour, activeMs: sql<number>`sum(${studyTicks.activeMs})` }).from(studyTicks).where(where).groupBy(hour),
      db.select({ courseId: studyTicks.courseId, activeMs: sql<number>`sum(${studyTicks.activeMs})` }).from(studyTicks).where(where).groupBy(studyTicks.courseId),
      db.select({ lifetimeMs: sql<number>`coalesce(sum(${studyTicks.activeMs}), 0)`, firstRecordedAt: sql<number | null>`min(${studyTicks.bucketStart})` }).from(studyTicks).where(eq(studyTicks.accountId, auth.user.userId)),
      db.select({ id: studyTicks.sessionId }).from(studyTicks).where(where).groupBy(studyTicks.sessionId).having(sql`sum(${studyTicks.activeMs}) >= ${EFFORT_MIN_SESSION_MS}`),
      db.all<EffortSummary["recent"][number]>(sql`
        with ordered as (
          select t.session_id, s.course_id, s.course_name, s.chapter_number, t.bucket_start, t.active_ms,
            coalesce(t.first_at, t.bucket_start) as first_at,
            coalesce(t.last_at, t.bucket_start + t.active_ms) as last_at,
            case when t.first_at is null or t.last_at is null then 1 else 0 end as approximate,
            lag(coalesce(t.last_at, t.bucket_start + t.active_ms)) over (partition by t.session_id order by t.bucket_start) as previous_end
          from study_ticks t inner join study_sessions s on s.id = t.session_id
          where t.account_id = ${auth.user.userId} and s.account_id = ${auth.user.userId} and t.bucket_start >= ${since}
        ), periods as (
          select *, sum(active_ms) over (partition by session_id) as session_ms,
            sum(case when previous_end is null or first_at - previous_end > ${EFFORT_IDLE_MS} then 1 else 0 end)
            over (partition by session_id order by bucket_start rows unbounded preceding) as period
          from ordered
        )
        select session_id || ':' || min(bucket_start) as id, course_id as courseId, course_name as courseName,
          chapter_number as chapterNumber, min(first_at) as startedAt, max(last_at) as lastAt,
          sum(active_ms) as activeMs, max(approximate) as approximate
        from periods group by session_id, period
        having max(session_ms) >= ${EFFORT_MIN_SESSION_MS}
        order by max(last_at) desc limit 12
      `),
    ]);
    return answer({ days, offset, generatedAt: now, firstRecordedAt: totals[0]?.firstRecordedAt ?? null, lifetimeMs: totals[0]?.lifetimeMs ?? 0, activeMs: daily.reduce((sum, row) => sum + Number(row.activeMs), 0), sessions: validSessions.length, daily, hours, courses: courseTotals, recent: recent.map(period => ({ ...period, approximate: !!period.approximate })) });
  } catch { return answer({ error: "学习统计读取失败" }, 503); }
}

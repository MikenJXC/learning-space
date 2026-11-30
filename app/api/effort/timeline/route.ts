import { and, asc, eq, gt, gte, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { studySpans, studyTicks } from "@/db/schema";
import { requireApiUser } from "@/lib/auth";
import { STUDY_HOUR_MS, studyHour, studyWindow, studyDayRange, type TimelineInterval } from "@/lib/effort-timeline";
import { EFFORT_BUCKET_MS } from "@/lib/study-effort";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.response) return auth.response;
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const url = new URL(request.url), now = Date.now();
    const ago = Number(url.searchParams.get("agoMs") ?? 0);
    const end = url.searchParams.has("end") ? Number(url.searchParams.get("end")) : now - ago;
    if (!Number.isSafeInteger(ago) || ago < 0 || ago > STUDY_HOUR_MS || !Number.isSafeInteger(end) || end < STUDY_HOUR_MS || end > now + 2000) return Response.json({ error: "学习记录无效" }, { status: 400, headers });
    const scope = url.searchParams.get("scope") ?? "hour";
    if (scope !== "hour" && scope !== "day") return Response.json({ error: "学习记录无效" }, { status: 400, headers });
    const day = scope === "day" ? studyDayRange(end, Number(url.searchParams.get("offset") ?? 480), url.searchParams.get("date")) : null;
    if (scope === "day" && !day) return Response.json({ error: "学习记录无效" }, { status: 400, headers });
    const start = day?.start ?? end - STUDY_HOUR_MS, queryEnd = day ? Math.min(day.end, end) : end, db = getDb();
    const [precise, ticks] = await Promise.all([
      db.select({ firstAt: studySpans.firstAt, lastAt: studySpans.lastAt, sessionId: studySpans.sessionId }).from(studySpans)
        .where(and(eq(studySpans.accountId, auth.user.userId), gt(studySpans.lastAt, start), lt(studySpans.firstAt, queryEnd))).orderBy(asc(studySpans.firstAt)),
      db.select().from(studyTicks).where(and(eq(studyTicks.accountId, auth.user.userId), gte(studyTicks.bucketStart, Math.floor(start / EFFORT_BUCKET_MS) * EFFORT_BUCKET_MS), lt(studyTicks.bucketStart, queryEnd))),
    ]);
    const estimated: TimelineInterval[] = ticks.filter(tick => !precise.some(span => span.sessionId === tick.sessionId && span.firstAt < (tick.lastAt ?? tick.bucketStart + EFFORT_BUCKET_MS) && span.lastAt > (tick.firstAt ?? tick.bucketStart)))
      .map(tick => {
        const firstAt = tick.firstAt ?? tick.bucketStart;
        return { firstAt, lastAt: Math.min(tick.lastAt ?? tick.bucketStart + EFFORT_BUCKET_MS, firstAt + tick.activeMs), approximate: true };
      });
    const intervals = [...precise, ...estimated].map(item => ({ ...item, lastAt: Math.min(item.lastAt, queryEnd) }));
    return Response.json(day ? { ...studyWindow(day.start, day.end, intervals), date: day.date, asOf: day.asOf, offset: day.offset } : studyHour(end, intervals), { headers });
  } catch { return Response.json({ error: "学习时间线读取失败，请重试" }, { status: 503, headers }); }
}

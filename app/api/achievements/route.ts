import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { achievementUnlocks } from "@/db/schema";
import { json, requireApiUser } from "@/lib/auth";
import { ACHIEVEMENTS, achievementStates } from "@/lib/achievements";
import { achievementMetrics } from "@/lib/achievement-server";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.response) return auth.response;
  const offset = Number(new URL(request.url).searchParams.get("offset") ?? 480);
  if (!Number.isInteger(offset) || offset < -720 || offset > 840) return json({ error: "学习记录无效" }, 400);
  try {
    const metrics = await achievementMetrics(auth.user.userId, offset);
    const unlocked = await getDb().select().from(achievementUnlocks).where(eq(achievementUnlocks.accountId, auth.user.userId));
    return json({ accountId: auth.user.userId, achievements: achievementStates(metrics, unlocked), newlyEarned: [] });
  } catch { return json({ error: "成就读取失败，请稍后重试" }, 503); }
}

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.response) return auth.response;
  let offset: number;
  try {
    const raw = await request.text();
    if (raw.length > 1024) throw new Error();
    offset = JSON.parse(raw).offset;
    if (!Number.isInteger(offset) || offset < -720 || offset > 840) throw new Error();
  } catch { return json({ error: "学习记录无效" }, 400); }
  try {
    const db = getDb(), accountId = auth.user.userId, now = Date.now();
    const metrics = await achievementMetrics(accountId, offset);
    const earned = ACHIEVEMENTS.filter(a => metrics[a.metric] >= a.target);
    if (earned.length) await db.insert(achievementUnlocks).values(earned.map(a => ({ accountId, achievementId: a.id, unlockedAt: now }))).onConflictDoNothing();
    // Atomically claim notifications across tabs/devices. Refresh never replays
    // old celebrations, and deleting a course cannot revoke an earned badge.
    const claimed = await db.update(achievementUnlocks).set({ notifiedAt: now })
      .where(and(eq(achievementUnlocks.accountId, accountId), isNull(achievementUnlocks.notifiedAt), inArray(achievementUnlocks.achievementId, ACHIEVEMENTS.map(a => a.id)))).returning();
    const unlocked = await db.select().from(achievementUnlocks).where(eq(achievementUnlocks.accountId, accountId));
    return json({ accountId, achievements: achievementStates(metrics, unlocked), newlyEarned: claimed.map(a => a.achievementId) });
  } catch { return json({ error: "成就读取失败，请稍后重试" }, 503); }
}

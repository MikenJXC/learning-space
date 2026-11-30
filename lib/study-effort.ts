export const EFFORT_BUCKET_MS = 15000;
export const EFFORT_IDLE_MS = 120000;
export const EFFORT_WINDOW_MS = 600000;
export const EFFORT_MIN_SESSION_MS = 10000;
export const EFFORT_MAX_GAP_MS = 5000;
export const EFFORT_CLOCK_TOLERANCE_MS = 2000;
export type EffortTick = { bucketStart: number; activeMs: number; assetId: string; firstAt?: number; lastAt?: number };

export function addActiveInterval(queue: Map<number, EffortTick>, start: number, end: number, assetId: string) {
  if (end <= start || end - start > EFFORT_MAX_GAP_MS) return;
  for (let cursor = start; cursor < end;) {
    const bucketStart = Math.floor(cursor / EFFORT_BUCKET_MS) * EFFORT_BUCKET_MS;
    const until = Math.min(end, bucketStart + EFFORT_BUCKET_MS);
    const old = queue.get(bucketStart);
    const firstAt = Math.min(old?.firstAt ?? cursor, cursor), lastAt = Math.max(old?.lastAt ?? until, until);
    queue.set(bucketStart, { bucketStart, firstAt, lastAt, activeMs: Math.min(EFFORT_BUCKET_MS, lastAt - firstAt, (old?.activeMs ?? 0) + until - cursor), assetId: old?.assetId ?? assetId });
    cursor = until;
  }
}

export function validEffortTicks(input: unknown, now: number): EffortTick[] | null {
  if (!Array.isArray(input) || !input.length || input.length > 40) return null;
  const unique = new Set<number>();
  const result: EffortTick[] = [];
  for (const tick of input) {
    const precise = tick?.firstAt !== undefined || tick?.lastAt !== undefined;
    const allowance = precise ? EFFORT_CLOCK_TOLERANCE_MS : 0;
    if (!tick || !Number.isSafeInteger(tick.bucketStart) || tick.bucketStart % EFFORT_BUCKET_MS !== 0 ||
      tick.bucketStart < now - EFFORT_WINDOW_MS || tick.bucketStart > now + allowance ||
      !Number.isSafeInteger(tick.activeMs) || tick.activeMs < 1 || tick.activeMs > Math.min(EFFORT_BUCKET_MS, now + allowance - tick.bucketStart) ||
      typeof tick.assetId !== "string" || tick.assetId.length > 64 || !tick.assetId || unique.has(tick.bucketStart)) return null;
    if (precise && (!Number.isSafeInteger(tick.firstAt) || !Number.isSafeInteger(tick.lastAt) ||
        tick.firstAt < tick.bucketStart || tick.lastAt > tick.bucketStart + EFFORT_BUCKET_MS ||
        tick.lastAt > now + allowance || tick.lastAt <= tick.firstAt || tick.activeMs > tick.lastAt - tick.firstAt)) return null;
    unique.add(tick.bucketStart); result.push({ bucketStart: tick.bucketStart, activeMs: tick.activeMs, assetId: tick.assetId,
      ...(precise ? { firstAt: tick.firstAt, lastAt: tick.lastAt } : {}) });
  }
  return result;
}

export function effortRangeStart(now: number, days: number, offset: number) {
  const shifted = new Date(now + offset * 60000);
  return Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() - days + 1) - offset * 60000;
}
export function dayKey(time: number, offset: number) { return new Date(time + offset * 60000).toISOString().slice(0, 10); }
export function effortDays(now: number, days: number, offset: number, daily: Array<{ date: string; activeMs: number }>) {
  const first = effortRangeStart(now, days, offset);
  const values = new Map(daily.map(item => [item.date, Number(item.activeMs)]));
  return Array.from({ length: days }, (_, i) => { const date = dayKey(first + i * 86400000, offset); return { date, activeMs: values.get(date) ?? 0 }; });
}
export function effortStreak(daily: Array<{ date: string; activeMs: number }>, today: string) {
  const active = new Set(daily.filter(d => d.activeMs >= EFFORT_MIN_SESSION_MS).map(d => d.date));
  const todayUtc = Date.parse(today + "T00:00:00Z");
  let cursor = active.has(today) ? todayUtc : todayUtc - 86400000;
  let streak = 0;
  while (active.has(new Date(cursor).toISOString().slice(0, 10))) { streak++; cursor -= 86400000; }
  return streak;
}

export type EffortSummary = {
  days: number; offset: number; generatedAt: number; firstRecordedAt: number | null;
  activeMs: number; lifetimeMs: number; sessions: number;
  daily: Array<{ date: string; activeMs: number }>;
  hours: Array<{ hour: number; activeMs: number }>;
  courses: Array<{ courseId: string; activeMs: number }>;
  recent: Array<{ id: string; courseId: string; courseName: string; chapterNumber: number; startedAt: number; lastAt: number; activeMs: number; approximate?: boolean }>;
};

// Format using the same fixed UTC offset used by the server's calendar/hours.
// Include the ending date when a reading period crosses midnight.
export function effortTimeRange(start: number, end: number, offset: number, locale?: string) {
  const options = { timeZone: "UTC" };
  const first = new Date(start + offset * 60000), last = new Date(end + offset * 60000);
  const date = (value: Date) => value.toLocaleDateString(locale, options);
  const time = (value: Date) => value.toLocaleTimeString(locale, { ...options, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  return `${date(first)} · ${time(first)}–${dayKey(start, offset) === dayKey(end, offset) ? "" : date(last) + " "}${time(last)}`;
}
export function effortOffsetLabel(offset: number) {
  return `UTC${offset < 0 ? "−" : "+"}${String(Math.floor(Math.abs(offset) / 60)).padStart(2, "0")}:${String(Math.abs(offset) % 60).padStart(2, "0")}`;
}

import { EFFORT_CLOCK_TOLERANCE_MS, EFFORT_MAX_GAP_MS, EFFORT_WINDOW_MS } from "./study-effort.ts";

export const STUDY_HOUR_MS = 3600000;
export const STUDY_DAY_MS = 24 * STUDY_HOUR_MS;
export type StudySpan = { number: number; firstAt: number; lastAt: number; assetId: string };
export type TimelineInterval = { firstAt: number; lastAt: number; approximate?: boolean };
export type StudyHourSegment = { id: string; start: number; end: number; fullStart: number; fullEnd: number; approximate: boolean };
export type StudyHour = { start: number; end: number; activeMs: number; segments: StudyHourSegment[] };
export type StudyDay = StudyHour & { date: string; asOf: number; offset: number };

export function studyDayRange(asOf: number, offset: number, date?: string | null) {
  if (!Number.isSafeInteger(asOf) || !Number.isInteger(offset) || offset < -720 || offset > 840) return null;
  const today = new Date(asOf + offset * 60000).toISOString().slice(0, 10);
  const selected = date ?? today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(selected) || selected > today) return null;
  const midnight = Date.parse(`${selected}T00:00:00Z`);
  if (!Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0, 10) !== selected) return null;
  const start = midnight - offset * 60000;
  return { date: selected, start, end: start + STUDY_DAY_MS, asOf, offset };
}

export function validStudySpans(input: unknown, now: number): StudySpan[] | null {
  if (!Array.isArray(input) || input.length > 40) return null;
  const seen = new Set<number>();
  const result: StudySpan[] = [];
  for (const span of input) {
    if (!span || !Number.isSafeInteger(span.number) || span.number < 1 || span.number > 1000000 || seen.has(span.number) ||
      !Number.isSafeInteger(span.firstAt) || !Number.isSafeInteger(span.lastAt) || span.firstAt < 0 || span.lastAt <= span.firstAt ||
      span.lastAt - span.firstAt > 86400000 || span.lastAt < now - EFFORT_WINDOW_MS || span.lastAt > now + EFFORT_CLOCK_TOLERANCE_MS ||
      typeof span.assetId !== "string" || !span.assetId || span.assetId.length > 64) return null;
    seen.add(span.number); result.push({ number: span.number, firstAt: span.firstAt, lastAt: span.lastAt, assetId: span.assetId });
  }
  return result;
}

// Keep starts/stops distinct, including several pauses inside a 15-second slot.
// A null open number forces a new span after focus/visibility/idle transitions.
export function appendStudySpan(queue: Map<number, StudySpan>, open: number | null, number: number, start: number, end: number, assetId: string) {
  if (end <= start || end - start > EFFORT_MAX_GAP_MS) return open;
  const previous = open === null ? undefined : queue.get(open);
  if (previous && previous.lastAt === start && end - previous.firstAt <= 86400000) {
    previous.lastAt = end; return previous.number;
  }
  queue.set(number, { number, firstAt: start, lastAt: end, assetId });
  return number;
}

export function studyHour(end: number, intervals: TimelineInterval[]): StudyHour {
  return studyWindow(end - STUDY_HOUR_MS, end, intervals);
}

export function studyWindow(start: number, end: number, intervals: TimelineInterval[]): StudyHour {
  const exact = merge(intervals.filter(item => !item.approximate), false);
  // Old ticks have no complete pause boundaries. Show them as estimates only,
  // and subtract newer precise coverage rather than counting it twice.
  const estimates: TimelineInterval[] = [];
  for (const old of intervals.filter(item => item.approximate)) {
    let pieces = [{ ...old }];
    for (const precise of exact) pieces = pieces.flatMap(piece => {
      if (precise.lastAt <= piece.firstAt || precise.firstAt >= piece.lastAt) return [piece];
      return [
        ...(piece.firstAt < precise.firstAt ? [{ ...piece, lastAt: precise.firstAt }] : []),
        ...(piece.lastAt > precise.lastAt ? [{ ...piece, firstAt: precise.lastAt }] : []),
      ];
    });
    estimates.push(...pieces);
  }
  const segments = [...exact, ...merge(estimates, true)].filter(item => item.lastAt > start && item.firstAt < end)
    .sort((a, b) => a.firstAt - b.firstAt).map((item, index) => ({
      id: `${item.firstAt}:${index}`, start: Math.max(start, item.firstAt), end: Math.min(end, item.lastAt),
      fullStart: item.firstAt, fullEnd: Math.min(end, item.lastAt), approximate: !!item.approximate,
    }));
  return { start, end, segments, activeMs: segments.reduce((sum, item) => sum + item.end - item.start, 0) };
}

export function sliceStudyWindow(data: StudyHour, start: number, end: number): StudyHour {
  return studyWindow(start, end, data.segments.map(segment => ({ firstAt: segment.start, lastAt: segment.end, approximate: segment.approximate })));
}

function merge(intervals: TimelineInterval[], joinTouching: boolean): TimelineInterval[] {
  const result: TimelineInterval[] = [];
  for (const item of intervals.filter(item => Number.isFinite(item.firstAt) && Number.isFinite(item.lastAt) && item.lastAt > item.firstAt).sort((a, b) => a.firstAt - b.firstAt)) {
    const previous = result.at(-1);
    if (previous && (item.firstAt < previous.lastAt || (joinTouching && item.firstAt === previous.lastAt))) previous.lastAt = Math.max(previous.lastAt, item.lastAt);
    else result.push({ ...item });
  }
  return result;
}

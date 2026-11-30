export type AchievementMetrics = {
  sessions: number; lifetimeMs: number; activeDays: number; bestStreak: number;
  finishedChapters: number; completedCourses: number; notes: number; exploredCourses: number; bestDayMs: number;
};
export type AchievementDefinition = {
  id: string; group: string; metric: keyof AchievementMetrics; target: number;
  title: string; detail: string; cheer: string; enTitle: string; enDetail: string; enCheer: string;
};
const definition = (id: string, group: string, metric: keyof AchievementMetrics, target: number,
  title: string, detail: string, cheer: string, enTitle: string, enDetail: string, enCheer: string): AchievementDefinition =>
  ({ id, group, metric, target, title, detail, cheer, enTitle, enDetail, enCheer });
const minute = 60000;
export const ACHIEVEMENTS: AchievementDefinition[] = [
  definition("first-session", "学习足迹", "sessions", 1, "迈出第一步", "完成1次有效学习（至少10秒）", "你已经开始了，这一步就值得庆祝。", "First step", "Complete 1 study session (at least 10 seconds)", "You showed up. That first step is worth celebrating."),
  definition("sessions-10", "学习足迹", "sessions", 10, "十次赴约", "累计完成10次有效学习", "十次愿意开始，是你给自己的十次支持。", "Ten returns", "Complete 10 study sessions", "Ten fresh starts. Ten times you showed up for yourself."),
  definition("sessions-50", "学习足迹", "sessions", 50, "熟悉的学习座位", "累计完成50次有效学习", "一次次回来，学习已经有了你的节奏。", "A familiar seat", "Complete 50 study sessions", "Every return is helping you find your own rhythm."),
  definition("sessions-100", "学习足迹", "sessions", 100, "百次相逢", "累计完成100次有效学习", "这一百次相逢，都是实实在在的努力。", "One hundred visits", "Complete 100 study sessions", "A hundred visits, each one a real act of effort."),
  ...[
    [10, "十分钟的种子", "Ten-minute seed", "短短十分钟，也能长出一点新的理解。", "A little understanding can grow in just ten minutes."],
    [30, "半小时的积累", "Half an hour invested", "这些专注的片刻，已经慢慢汇成半小时。", "Those focused moments have added up to half an hour."],
    [60, "一小时的积累", "One hour invested", "这一小时属于你，也属于正在进步的你。", "This hour belongs to you and the progress you are making."],
    [180, "三小时的小山丘", "A three-hour hill", "回头看，你已经走过一段不短的路。", "Look back: you have already covered some real ground."],
    [600, "十小时的底气", "Ten hours of confidence", "你的底气，正在一次次专注里慢慢生长。", "Your confidence is growing, one focused moment at a time."],
    [1800, "三十小时的星光", "Thirty hours of starlight", "散落的时间被你认真收集，变成了亮亮的积累。", "You gathered small pieces of time into something bright."],
  ].map(([minutes, title, enTitle, cheer, enCheer]) => definition(`minutes-${minutes}`, "专注积累", "lifetimeMs", Number(minutes) * minute, String(title), `累计有效学习${minutes}分钟`, String(cheer), String(enTitle), `Study for ${minutes} minutes in total`, String(enCheer))),
  ...[5, 10, 30, 100].map(days => definition(`days-${days}`, "坚持的日子", "activeDays", days, `${days}天的脚印`, `累计有${days}天进行有效学习，不要求连续`, "每一个愿意学习的日子，都被好好记住了。", `${days} days of footprints`, `Study on ${days} days; they do not need to be consecutive`, "Every day you chose to learn has been remembered.")),
  ...[3, 7, 14, 30, 100].map(days => definition(`streak-${days}`, "坚持的日子", "bestStreak", days, `${days}天的小火苗`, `曾连续${days}天进行有效学习`, "这一段坚持值得庆祝。以后慢一点，也没有关系。", `${days}-day spark`, `Reach a ${days}-day study streak`, "This stretch of effort is worth celebrating. It is okay to slow down, too.")),
  ...[1, 3, 5, 10, 20, 50].map(chapters => definition(`chapters-${chapters}`, "阅读探索", "finishedChapters", chapters, chapters === 1 ? "读完一章" : `${chapters}章的远行`, `有${chapters}章按各课程的进度依据读至末尾`, "又一段阅读有了落点。那些不懂的，也可以慢慢回来弄懂。", chapters === 1 ? "One chapter read" : `${chapters} chapters explored`, `Reach the end of ${chapters} chapters using each course's progress basis`, "Another part of your reading has a landing place. You can always revisit the tricky parts.")),
  ...[1, 3].map(count => definition(`courses-${count}`, "阅读探索", "completedCourses", count, `${count}门课的完整足迹`, `有${count}门课的现有章节全部读至末尾`, "从开头走到这里，这一路的投入都属于你。", `${count} courses, end to end`, `Reach the end of all current chapters in ${count} courses`, "From the beginning to here, every bit of that effort is yours.")),
  ...[1, 5, 20].map(count => definition(`notes-${count}`, "记录与发现", "notes", count, count === 1 ? "落笔成记" : `${count}份自己的理解`, `保存${count}份至少80字的学习笔记`, "写下来的不仅是知识，也是你自己的思考。", count === 1 ? "Make it your own" : `${count} notes in your own words`, `Save ${count} notebooks with at least 80 characters each`, "What you wrote holds more than facts: it holds your own thinking.")),
  ...[3, 5].map(count => definition(`explore-${count}`, "记录与发现", "exploredCourses", count, `${count}门课的好奇心`, `在${count}门课程中各累计学习至少1分钟`, "你的好奇心，正在打开更多小小的世界。", `Curiosity across ${count} courses`, `Spend at least 1 minute in each of ${count} courses`, "Your curiosity is opening more little worlds.")),
  ...[30, 60].map(minutes => definition(`day-minutes-${minutes}`, "专注积累", "bestDayMs", minutes * minute, minutes === 30 ? "今天很投入" : "充实的一天", `曾在一天累计有效学习${minutes}分钟`, "今天的投入已经留下了。记得也给自己一点休息。", minutes === 30 ? "A focused day" : "A fulfilling day", `Study for ${minutes} minutes within one day`, "Today's effort is safely recorded. Remember to leave room for rest, too.")),
];

export const achievementEnglish = Object.fromEntries(ACHIEVEMENTS.flatMap(a => [[a.title, a.enTitle], [a.detail, a.enDetail], [a.cheer, a.enCheer]]));
export type AchievementState = { id: string; value: number; target: number; unlockedAt: number | null };
export type AchievementsResponse = { accountId: string; achievements: AchievementState[]; newlyEarned: string[] };

export function achievementStates(metrics: AchievementMetrics, unlocked: Array<{ achievementId: string; unlockedAt: number }>): AchievementState[] {
  const dates = new Map(unlocked.map(a => [a.achievementId, a.unlockedAt]));
  return ACHIEVEMENTS.map(a => ({ id: a.id, value: Math.max(0, metrics[a.metric]), target: a.target, unlockedAt: dates.get(a.id) ?? null }));
}

export function habitMetrics(daily: Array<{ date: string; activeMs: number }>) {
  const active = daily.filter(day => day.activeMs >= 10000).sort((a, b) => a.date.localeCompare(b.date));
  let run = 0, bestStreak = 0, previous = 0;
  for (const day of active) {
    const date = Date.parse(day.date + "T00:00:00Z");
    run = date - previous === 86400000 ? run + 1 : 1;
    previous = date; bestStreak = Math.max(bestStreak, run);
  }
  return { activeDays: active.length, bestStreak, bestDayMs: Math.max(0, ...daily.map(day => day.activeMs)), lifetimeMs: daily.reduce((sum, day) => sum + day.activeMs, 0) };
}

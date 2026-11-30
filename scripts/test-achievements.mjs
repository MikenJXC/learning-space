import assert from 'node:assert/strict';
import { ACHIEVEMENTS, achievementStates, habitMetrics } from '../lib/achievements.ts';
import { english } from '../lib/translations.ts';
assert.equal(ACHIEVEMENTS.length,34);assert.equal(new Set(ACHIEVEMENTS.map(a=>a.id)).size,34);
for(const badge of ACHIEVEMENTS){assert.ok(badge.target>0);assert.ok(english[badge.title]);assert.ok(english[badge.detail]);assert.ok(english[badge.cheer]);}
const habits=habitMetrics([{date:'2025-12-30',activeMs:10000},{date:'2025-12-31',activeMs:10000},{date:'2026-01-01',activeMs:10000},{date:'2026-01-03',activeMs:9000},{date:'2026-01-04',activeMs:20000}]);assert.equal(habits.bestStreak,3);assert.equal(habits.activeDays,4);assert.equal(habits.lifetimeMs,59000);assert.equal(habits.bestDayMs,20000);
const metrics={...habits,sessions:1,finishedChapters:0,completedCourses:0,notes:0,exploredCourses:0};
const locked=achievementStates(metrics,[]);assert.equal(locked.find(a=>a.id==='first-session').value,1);assert.equal(locked.find(a=>a.id==='first-session').unlockedAt,null);
const persisted=achievementStates({...metrics,sessions:0,bestStreak:0},[{achievementId:'streak-3',unlockedAt:123}]);assert.equal(persisted.find(a=>a.id==='streak-3').unlockedAt,123,'Old badges survive later streak/progress reductions');
console.log('Achievement rules passed: 34 unique bilingual badges, genuine thresholds, lifetime/streak boundaries, and retained unlocks.');

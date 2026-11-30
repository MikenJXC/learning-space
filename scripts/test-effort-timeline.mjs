import assert from 'node:assert/strict';
import { appendStudySpan, validStudySpans, studyHour, studyDayRange, studyWindow, sliceStudyWindow, STUDY_HOUR_MS } from '../lib/effort-timeline.ts';

const end=Date.UTC(2026,10,29,16,13,27),start=end-STUDY_HOUR_MS;
const periods=new Map();let current=appendStudySpan(periods,null,1,start,start+1000,'file');
current=appendStudySpan(periods,current,2,start+1000,start+2000,'file');
assert.equal(periods.size,1);assert.equal(periods.get(1).lastAt,start+2000);
current=appendStudySpan(periods,null,2,start+3000,start+4000,'file');
assert.equal(periods.size,2);assert.equal(current,2);
assert.equal(appendStudySpan(periods,current,3,start+4000,start+20000,'file'),2,'Suspended timers cannot create spans');
const valid={number:1,firstAt:end-2000,lastAt:end,assetId:'file'};
assert.deepEqual(validStudySpans([valid],end),[valid]);assert.deepEqual(validStudySpans([],end),[]);
for(const invalid of [[valid,valid],[{...valid,number:0}],[{...valid,lastAt:valid.firstAt}],[{...valid,lastAt:end+2001}],[{...valid,firstAt:NaN}],[{...valid,assetId:''}],Array.from({length:41},(_,i)=>({...valid,number:i+1}))])assert.equal(validStudySpans(invalid,end),null);
const line=studyHour(end,[
 {firstAt:start-2000,lastAt:start+1000},
 {firstAt:start+2000,lastAt:start+5000},
 {firstAt:start+4000,lastAt:start+7000}, // another tab overlaps
 {firstAt:start+7000,lastAt:start+8000}, // stopped and resumed, touching
 {firstAt:end-2000,lastAt:end+10000},
 {firstAt:end+20000,lastAt:end+30000},
]);
assert.equal(line.start,start);assert.equal(line.end,end);assert.equal(line.segments.length,4);
assert.equal(line.activeMs,9000);assert.equal(line.segments[0].fullStart,start-2000);
assert.equal(line.segments.at(-1).end,end);assert.equal(line.segments.at(-1).fullEnd,end);
assert.deepEqual(studyHour(end,[]),{start,end,segments:[],activeMs:0});
const old=studyHour(end,[{firstAt:start,lastAt:start+10000,approximate:true},{firstAt:start+3000,lastAt:start+6000}]);
assert.equal(old.activeMs,10000,'Legacy and exact intervals cannot double-count');assert.equal(old.segments.length,3);
assert.ok(old.segments.some(s=>s.approximate));
assert.equal(studyHour(end,[{firstAt:start,lastAt:start+1000,approximate:true},{firstAt:start+1000,lastAt:start+2000,approximate:true}]).segments.length,1,'Adjacent historical ticks are one estimated line');
console.log('Study hour checks passed: short pauses, sleep, validation, crossing midnight, hour clipping, overlapping tabs, explicit starts/stops and legacy estimates.');
const asOf=Date.UTC(2026,10,30,8,18,42),day=studyDayRange(asOf,480);
assert.equal(day.date,'2026-11-30');assert.equal(day.start,Date.UTC(2026,10,29,16));assert.equal(day.end-day.start,24*STUDY_HOUR_MS);assert.equal(day.asOf,asOf);
assert.equal(studyDayRange(asOf,-600).date,'2026-11-29','Day follows the chosen device timezone');
for(const date of ['2026-11-31','2026-02-29','2026-12-01','invalid','2026-1-1'])assert.equal(studyDayRange(asOf,480,date),null);
assert.ok(studyDayRange(asOf,480,'2024-02-29'));assert.equal(studyDayRange(asOf,841),null);
const daily=studyWindow(day.start,day.end,[{firstAt:day.start-1000,lastAt:day.start+1000},{firstAt:day.start+STUDY_HOUR_MS-1000,lastAt:day.start+STUDY_HOUR_MS+1000},{firstAt:day.end-1000,lastAt:day.end+1000}]);
const hourly=Array.from({length:24},(_,i)=>sliceStudyWindow(daily,day.start+i*STUDY_HOUR_MS,day.start+(i+1)*STUDY_HOUR_MS));
assert.equal(daily.activeMs,4000);assert.equal(hourly.reduce((sum,h)=>sum+h.activeMs,0),daily.activeMs,'Hour detail preserves the complete day total without boundary double-counts');
assert.equal(sliceStudyWindow(daily,day.start+6*STUDY_HOUR_MS,day.start+12*STUDY_HOUR_MS).activeMs,0);
console.log('Day checks passed: local calendar day, leap dates, future-date rejection, midnight clipping and hour/day total consistency.');

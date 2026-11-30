import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { drizzle } from 'drizzle-orm/d1';
import * as orm from 'drizzle-orm';
import * as schema from '../db/schema.ts';
import * as effort from '../lib/study-effort.ts';
import * as timeline from '../lib/effort-timeline.ts';
import ts from 'typescript';

// Exercise actual generated migrations and route SQL against an isolated DB.
const sqlite=new DatabaseSync(':memory:');
for(const entry of JSON.parse(fs.readFileSync('drizzle/meta/_journal.json','utf8')).entries) sqlite.exec(fs.readFileSync(`drizzle/${entry.tag}.sql`,'utf8'));
const binding={prepare(query){return {params:[],bind(...params){this.params=params;return this},async all(){return {results:sqlite.prepare(query).all(...this.params),success:true}},async run(){sqlite.prepare(query).run(...this.params);return{success:true}},async raw(){const statement=sqlite.prepare(query);statement.setReturnArrays(true);return statement.all(...this.params)}}},async batch(statements){return Promise.all(statements.map(statement=>statement.all()))}};
const db=drizzle(binding,{schema});
let user='a';
const auth={requireApiUser:async()=>user?{user:{userId:user}}:{response:Response.json({}, {status:401})}};
function route(file){const exports={};new Function('require','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>({'drizzle-orm':orm,'@/db':{getDb:()=>db},'@/db/schema':schema,'@/lib/auth':auth,'@/lib/study-effort':effort,'@/lib/effort-timeline':timeline})[name],exports);return exports;}
const post=route('app/api/effort/route.ts').POST,get=route('app/api/effort/timeline/route.ts').GET;
const end=Date.now()-2000,start=end-6000,session='00000000-0000-4000-8000-000000000001';
for(const account of ['a','b']) {
 sqlite.prepare('insert into accounts(id,username,username_key,password_hash,role,version,created_at) values (?,?,?,?,?,?,?)').run(account,account,account,'test-only','member',1,end);
 sqlite.prepare('insert into courses(id,owner_id,name,created_at) values (?,?,?,?)').run(`course-${account}`,account,'test course',end);
 sqlite.prepare('insert into chapters(id,course_id,chapter_number,created_at) values (?,?,?,?)').run(`chapter-${account}`,`course-${account}`,1,end);
 sqlite.prepare('insert into assets(id,chapter_id,kind,file_name,mime_type,size,r2_key,created_at) values (?,?,?,?,?,?,?,?)').run(`file-${account}`,`chapter-${account}`,'slides','test.pdf','application/pdf',1,'test',end);
}
const send=body=>post(new Request('https://example.test/api/effort',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));
const span={number:1,firstAt:start,lastAt:start+1000,assetId:'file-a'};
const body={sessionId:session,ticks:[],spans:[span,{...span,number:2,firstAt:start+2000,lastAt:start+3000}]};
assert.equal((await send(body)).status,200);
assert.equal((await send(body)).status,200);
assert.equal(sqlite.prepare('select count(*) as n from study_spans').get().n,2,'Retries are idempotent');
let response=await get(new Request(`https://example.test/api/effort/timeline?end=${end}`));assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/private.*no-store/);
let result=await response.json();assert.equal(result.end,end);assert.equal(result.activeMs,2000);assert.equal(result.segments.length,2);assert.ok(result.segments.every(s=>!s.approximate));
assert.equal((await send({...body,spans:[{...span,lastAt:start+1500}]})).status,200);
assert.equal((await send({...body,spans:[span]})).status,200);
assert.equal(sqlite.prepare('select last_at as e from study_spans where span_number=1').get().e,start+1500,'An older retry cannot shorten a period');
user='b';result=await (await get(new Request(`https://example.test/api/effort/timeline?end=${end}`))).json();assert.equal(result.segments.length,0,'Another account cannot see periods');
assert.equal((await send(body)).status,404,'Another account cannot write to the source asset');
assert.equal((await send({...body,spans:[{...span,assetId:'file-b'}]})).status,400,'Session IDs cannot be reused across accounts');
user=null;assert.equal((await get(new Request('https://example.test/api/effort/timeline'))).status,401);
user='a';assert.equal((await get(new Request('https://example.test/api/effort/timeline?end=NaN'))).status,400);
assert.equal((await send({...body,spans:[{...span,lastAt:Date.now()+10000}]})).status,400);
const oldSession='00000000-0000-4000-8000-000000000002',bucket=Math.floor((end-30000)/15000)*15000;
assert.equal((await send({sessionId:oldSession,ticks:[{bucketStart:bucket,activeMs:1000,assetId:'file-a'}]})).status,200,'Previous client versions still upload');
result=await (await get(new Request(`https://example.test/api/effort/timeline?end=${end}`))).json();assert.ok(result.segments.some(s=>s.approximate),'Historical ticks are labeled estimated');
const date=timeline.studyDayRange(end,480).date;
const dayResponse=await get(new Request(`https://example.test/api/effort/timeline?scope=day&end=${end}&offset=480&date=${date}`));assert.equal(dayResponse.status,200);
const daily=await dayResponse.json();assert.equal(daily.end-daily.start,24*timeline.STUDY_HOUR_MS);assert.equal(daily.asOf,end);assert.equal(daily.date,date);
assert.ok(daily.segments.every(s=>s.end<=end),'Today excludes time after the frozen snapshot');
assert.equal((await get(new Request(`https://example.test/api/effort/timeline?scope=day&offset=841`))).status,400);
assert.equal((await get(new Request(`https://example.test/api/effort/timeline?scope=day&date=2026-02-30`))).status,400);
assert.equal((await get(new Request(`https://example.test/api/effort/timeline?scope=week`))).status,400);
user='b';const privateDay=await (await get(new Request(`https://example.test/api/effort/timeline?scope=day&end=${end}&offset=480`))).json();assert.equal(privateDay.segments.length,0);
sqlite.close();console.log('Timeline API: migrations, actual SQL, retries, frozen hour/day endpoints, account isolation, old clients and input validation passed.');

import assert from 'node:assert/strict';
import {copiedAssetValues,freshLibraryCopyTarget,libraryCopyId,libraryCopyPages} from '../lib/library-copy.ts';

const now=1800000000000,newMember={id:'student',role:'member',createdAt:now};
assert.equal(freshLibraryCopyTarget(newMember,'owner',now),true);
assert.equal(freshLibraryCopyTarget(newMember,'student',now),false);
assert.equal(freshLibraryCopyTarget({...newMember,role:'owner'},'other-owner',now),false);
assert.equal(freshLibraryCopyTarget({...newMember,createdAt:now-86400001},'owner',now),false);
assert.equal(freshLibraryCopyTarget({...newMember,createdAt:now+5001},'owner',now),false);

const first=await libraryCopyId('asset','student','source');
assert.equal(await libraryCopyId('asset','student','source'),first);
assert.notEqual(await libraryCopyId('asset','another-student','source'),first);
assert.notEqual(await libraryCopyId('chapter','student','source'),first);
assert.notEqual(await libraryCopyId('asset','student','other-source'),first);
assert.match(first,/^[a-f0-9]{8}-[a-f0-9]{4}-5[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);

const imported=copiedAssetValues({kind:'slides',fileName:'lecture.pptx',mimeType:'application/test',size:123,readingPage:20,readingTotal:50,readingUpdatedAt:now,notes:'private',achievements:['private'],r2Key:'owner/private'},'copy','new-chapter','student/independent');
assert.deepEqual(Object.keys(imported).sort(),['id','chapterId','kind','fileName','mimeType','size','r2Key','createdAt'].sort());
assert.equal(imported.id,'copy');assert.equal(imported.chapterId,'new-chapter');assert.equal(imported.r2Key,'student/independent');
assert.equal(imported.readingPage,undefined);assert.equal(imported.notes,undefined);assert.equal(imported.achievements,undefined);

assert.deepEqual(libraryCopyPages([1,2,50]),[1,2,50]);
for(const invalid of [[],[1,1],['1'],[1.5],[0],[-1],[100001],[NaN],[Infinity],[1,2,3,4,5,6,7],null])assert.throws(()=>libraryCopyPages(invalid));
console.log('Library copy privacy, independent IDs, resumption and page bounds passed.');

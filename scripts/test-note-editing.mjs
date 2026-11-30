import assert from 'node:assert/strict';
import { NOTE_MAX_LENGTH, replaceNoteSelection } from '../lib/note-editing.ts';

assert.deepEqual(replaceNoteSelection('章节笔记：旧内容。', 5, 8, '新内容\r\n第二行'), { body: '章节笔记：新内容\n第二行。', caret: 12 });
assert.deepEqual(replaceNoteSelection('abc', 1, 2, ''), { body: 'ac', caret: 1 });
assert.deepEqual(replaceNoteSelection('abc', 0, 3, '复制全文'), { body: '复制全文', caret: 4 });
assert.deepEqual(replaceNoteSelection('abc', 3, 3, '\n末尾'), { body: 'abc\n末尾', caret: 6 });
const full = 'a'.repeat(NOTE_MAX_LENGTH);
assert.deepEqual(replaceNoteSelection(full, 10, 12, 'XYZ'), { body: full.slice(0, 10) + 'XY' + full.slice(12), caret: 12 });
assert.deepEqual(replaceNoteSelection(full, 10, 10, 'XYZ'), { body: full, caret: 10 });
console.log('Note selection replacement, Chinese text, line endings and paste limits passed.');

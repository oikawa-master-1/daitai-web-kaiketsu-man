import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TEXT_CHARACTERS, assertTextSize, countText, normalizeLineEndings, removeDuplicateLines, removeEmptyLines, toHalfWidthAlphanumeric, transformText } from '../src/lib/text-utils.ts';
const none = { normalizeNewlines: false, toHalfWidth: false, trimEdges: false, removeEmptyLines: false, removeDuplicateLines: false };

test('Unicode codepoints, combining marks and whitespace have explicit counts', () => {
  assert.deepEqual(countText('A😀e\u0301　\t\n'), { codePoints: 7, withoutWhitespace: 4, lines: 2 });
  assert.deepEqual(countText('👨‍👩‍👧‍👦'), { codePoints: 7, withoutWhitespace: 7, lines: 1 });
  assert.deepEqual(countText(''), { codePoints: 0, withoutWhitespace: 0, lines: 0 });
  assert.deepEqual(countText('\r\n'), { codePoints: 2, withoutWhitespace: 0, lines: 2 });
});
test('LF normalization counts CRLF as one line break', () => {
  assert.equal(normalizeLineEndings('a\r\nb\rc\n'), 'a\nb\nc\n');
  assert.equal(countText('a\r\nb\rc\n').lines, 4);
});
test('empty-line removal retains nonblank contents and original separator type', () => {
  assert.equal(removeEmptyLines('  a  \r\n　\r\n\tb \r\n'), '  a  \r\n\tb ');
  assert.equal(removeEmptyLines('\n \r\n　'), '');
});
test('duplicate removal keeps the first line and original order, not sorted order', () => {
  assert.equal(removeDuplicateLines('b\r\na\r\nb\r\nc\r\na'), 'b\r\na\r\nc');
  assert.equal(removeDuplicateLines('a\n a\na'), 'a\n a');
  assert.equal(removeDuplicateLines('a\n\nb\n'), 'a\n\nb');
});
test('only full-width alphabet/digits/space are converted', () => {
  assert.equal(toHalfWidthAlphanumeric('Ａｚ０９　！カタカナ①ﬀ'), 'Az09 ！カタカナ①ﬀ');
});
test('trim affects document edges and the selected pipeline order is stable', () => {
  assert.equal(transformText('  a \n b \n  ', { ...none, trimEdges: true }), 'a \n b');
  assert.equal(transformText('　Ａ\r\n\r\nA\r\nＢ　', { ...none, normalizeNewlines: true, toHalfWidth: true, trimEdges: true, removeEmptyLines: true, removeDuplicateLines: true }), 'A\nB');
  assert.equal(transformText('x\r\ny', none), 'x\r\ny');
});
test('the 100,000-codepoint boundary accepts astral Unicode and rejects excess', () => {
  assert.doesNotThrow(() => assertTextSize('😀'.repeat(MAX_TEXT_CHARACTERS)));
  assert.throws(() => assertTextSize('a'.repeat(MAX_TEXT_CHARACTERS + 1)), /100,000/);
  assert.throws(() => assertTextSize('😀'.repeat(MAX_TEXT_CHARACTERS + 1)), /100,000/);
});

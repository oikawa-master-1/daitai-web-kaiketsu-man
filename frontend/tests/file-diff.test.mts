import assert from 'node:assert/strict';
import test from 'node:test';
import { compareTextFiles, MAX_DIFF_LINES, MAX_DIFF_TEXT_LENGTH } from '../src/lib/file-diff.ts';

test('変更行・追加行・削除行を整列し、左右の元の行番号を保持する', () => {
  const before = 'unchanged\nremoved\nanchor\nprice 10\nlast\n';
  const after = 'unchanged\nanchor\nprice 20\nlast\nadded\n';
  const rows = compareTextFiles(before, after);
  assert.deepEqual(rows.map(row => [row.kind, row.before?.number, row.after?.number]), [
    ['equal', 1, 1], ['removed', 2, undefined], ['equal', 3, 2],
    ['changed', 4, 3], ['equal', 5, 4], ['added', undefined, 5],
  ]);
  assert.equal(rows[3].before?.segments.filter(segment => segment.changed).map(segment => segment.text).join(''), '1');
  assert.equal(rows[3].after?.segments.filter(segment => segment.changed).map(segment => segment.text).join(''), '2');
});

test('空白と行末を比較し、左右の元データをそのまま再構築できる', () => {
  const before = '😀x😀  \r\n\tprint()\r\n\nend\r';
  const after = '😀y😀 \n  print()\r\n\nend';
  const rows = compareTextFiles(before, after);
  assert.deepEqual(rows.map(row => row.kind), ['changed', 'changed', 'equal', 'changed']);
  for (const [side, original] of [['before', before], ['after', after]] as const) {
    const lines = rows.flatMap(row => row[side] ?? []);
    assert.equal(lines.map(line => line.segments.map(segment => segment.text).join('') + line.ending).join(''), original);
  }
  assert.equal(rows[0].before?.ending, '\r\n');
  assert.equal(rows[0].after?.ending, '\n');
  assert.deepEqual(rows[3].before?.segments, [{ text: 'end', changed: false }]);
  assert.equal(rows[3].after?.ending, '');
});

test('空入力と空行を区別し、上限ちょうどの入力を扱う', () => {
  assert.deepEqual(compareTextFiles('', ''), []);
  assert.deepEqual(compareTextFiles('', '\n').map(row => [row.kind, row.after?.text, row.after?.ending]), [
    ['added', '', '\n'],
  ]);
  assert.equal(compareTextFiles('x\n'.repeat(MAX_DIFF_LINES), '').length, MAX_DIFF_LINES);
  const longest = 'x'.repeat(MAX_DIFF_TEXT_LENGTH);
  assert.equal(compareTextFiles(longest, longest)[0].before?.text, longest);
  assert.throws(() => compareTextFiles('', longest + 'x'), RangeError);
  assert.throws(() => compareTextFiles('x\n'.repeat(MAX_DIFF_LINES + 1), ''), RangeError);
});

test('改行形式を変えつつ行を追加しても、本文が同じ行を左右に揃える', () => {
  const rows = compareTextFiles('first\r\nlast\r\n', 'first\ninserted\nlast\n');
  assert.deepEqual(rows.map(row => [row.kind, row.before?.text, row.after?.text]), [
    ['changed', 'first', 'first'],
    ['added', undefined, 'inserted'],
    ['changed', 'last', 'last'],
  ]);
});

test('長い変更行でも、共通の前後と変更部分を区別して保持する', () => {
  const oldMiddle = 'x'.repeat(300);
  const newMiddle = 'y'.repeat(300);
  const [row] = compareTextFiles('begin' + oldMiddle + 'end', 'begin' + newMiddle + 'end');
  assert.deepEqual(row.before?.segments, [
    { text: 'begin', changed: false }, { text: oldMiddle, changed: true }, { text: 'end', changed: false },
  ]);
  assert.deepEqual(row.after?.segments, [
    { text: 'begin', changed: false }, { text: newMiddle, changed: true }, { text: 'end', changed: false },
  ]);
});

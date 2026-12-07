import assert from 'node:assert/strict';
import test from 'node:test';
import { markdownFitHeight, applyMarkdownAction, clampMarkdownRatio, safeMarkdownUrl, safeMarkdownImageUrl } from '../src/lib/markdown-editing.ts';

test('選択範囲の装飾は前後と日本語の改行を壊さず、再入力位置を返す', () => {
  const result = applyMarkdownAction('前\n日本語の文\n後', 2, 5, 'bold');
  assert.equal(result.value, '前\n**日本語**の文\n後');
  assert.equal(result.value.slice(result.start, result.end), '日本語');
  const empty = applyMarkdownAction('abc', 1, 1, 'link');
  assert.equal(empty.value, 'a[リンク名](https://example.com)bc');
  assert.equal(empty.value.slice(empty.start, empty.end), 'リンク名');
});
test('複数行のリストは選択した行だけに適用し、終端の次の行は変更しない', () => {
  assert.equal(applyMarkdownAction('前\n一\n二\n後', 2, 6, 'number').value, '前\n1. 一\n2. 二\n後');
  assert.equal(applyMarkdownAction('# 見出し\n本文', 2, 3, 'heading', 3).value, '### 見出し\n本文');
  assert.equal(applyMarkdownAction('項目', 0, 2, 'check').value, '- [ ] 項目');
});
test('コード内のバッククォートより長いフェンスを使い、元の文章を残す', () => {
  assert.equal(applyMarkdownAction('a`b', 0, 3, 'inline-code').value, '`` a`b ``');
  const code = applyMarkdownAction('前```js\nx\n```後', 1, 12, 'code');
  assert.ok(code.value.startsWith('前\n````text\n'));
  assert.ok(code.value.includes('```js\nx\n```'));
});
test('未選択の各構文が挿入でき、カーソル境界や分割比率を補正する', () => {
  for (const action of ['heading', 'bold', 'italic', 'strike', 'bullet', 'number', 'check', 'quote', 'rule', 'inline-code', 'code', 'link', 'image', 'table'] as const) {
    const result = applyMarkdownAction('prefix\n\nsuffix', 7, 7, action);
    assert.ok(result.value.startsWith('prefix\n')); assert.ok(result.value.endsWith('suffix'));
    assert.ok(result.start >= 0 && result.end <= result.value.length);
  }
  assert.equal(applyMarkdownAction('abc', -9, 99, 'italic').value, '*abc*');
  assert.equal(clampMarkdownRatio(-100), 25); assert.equal(clampMarkdownRatio(100), 75); assert.equal(clampMarkdownRatio(NaN), 50);
});
test('危険なURLを拒否し、画像は明示されたHTTP(S)だけを候補にする', () => {
  for (const unsafe of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)', 'file:///secret', 'blob:https://example.com/a']) assert.equal(safeMarkdownUrl(unsafe), '');
  for (const safe of ['https://example.com/a?q=1', 'http://example.com', '/tools/memo/', '#section', 'mailto:example@example.com']) assert.equal(safeMarkdownUrl(safe), safe);
  assert.equal(safeMarkdownImageUrl('https://example.com/img.png'), 'https://example.com/img.png');
  for (const image of ['data:image/svg+xml,<svg/>', '/image.png', '//example.com/img.png', 'file:///image.png']) assert.equal(safeMarkdownImageUrl(image), '');
});


test('フィット高さはviewportとヘッダーから計算し、通常より広げず極小・不正値でも操作高さを保つ', () => {
  const source = { normalHeight: 883, viewportHeight: 900, headerHeight: 64 };
  assert.equal(markdownFitHeight(source), 820);
  assert.deepEqual(source, { normalHeight: 883, viewportHeight: 900, headerHeight: 64 });
  assert.equal(markdownFitHeight({ ...source, viewportHeight: 1400 }), 883);
  assert.equal(markdownFitHeight({ ...source, viewportHeight: 100 }), 320);
  assert.equal(markdownFitHeight({ normalHeight: NaN, viewportHeight: NaN, headerHeight: -1 }), 320);
  assert.equal(markdownFitHeight({ ...source, normalHeight: 300 }), 300);
});

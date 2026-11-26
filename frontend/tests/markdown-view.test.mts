import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMarkdownView, MARKDOWN_VIEW_KEY } from '../src/lib/markdown-view.ts';

test('表示設定の既定値と壊れたデータは編集内容とは別に復元する', () => {
  for (const raw of [null, '{', 'null', '[]', '"text"']) assert.deepEqual(parseMarkdownView(raw), { selectedId: null, mode: 'split', ratio: 50, collapsed: [] });
  assert.equal(MARKDOWN_VIEW_KEY, 'web-kaiketsu-markdown-view-v1');
});
test('モード・選択文書・折りたたみを保持し、分割比率を操作可能な範囲へ収める', () => {
  assert.deepEqual(parseMarkdownView(JSON.stringify({ selectedId: 'doc1', mode: 'preview', ratio: 99, collapsed: ['a', 'a', '', 3] })), { selectedId: 'doc1', mode: 'preview', ratio: 75, collapsed: ['a', ''] });
  assert.equal(parseMarkdownView('{"ratio":-1}').ratio, 25);
  assert.equal(parseMarkdownView('{"ratio":"50","mode":"unknown"}').ratio, 50);
  assert.equal(parseMarkdownView('{"mode":"unknown"}').mode, 'split');
});

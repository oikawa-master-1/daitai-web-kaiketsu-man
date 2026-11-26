import test from 'node:test';
import assert from 'node:assert/strict';
import { createMarkdownBackup, emptyMarkdownSnapshot, importMarkdownFiles, markdownFilename, mergeMarkdownSnapshots, moveMarkdownDocument, moveMarkdownGroup, parseMarkdownBackup, parseMarkdownSnapshot, removeMarkdownGroup, searchMarkdownDocuments, validateMarkdownGroupName, MAX_MARKDOWN_BODY_BYTES, type MarkdownSnapshot } from '../src/lib/markdown-documents.ts';

const now = '2026-11-27T00:00:00.000Z';
const fixture = (): MarkdownSnapshot => ({ schemaVersion: 1, revision: 4, groups: [{ id: 'g1', name: 'AWS', color: '#4778b5', order: 0 }, { id: 'g2', name: '開発メモ', color: '#7b659f', order: 1 }], documents: [
  { id: 'd1', title: 'Lambda', body: '# 記録\n\n```python\nprint("日本語")\n```\n', groupId: 'g1', order: 1, createdAt: now, updatedAt: now },
  { id: 'd2', title: 'README', body: '|a|b|\n|-|-|\n|1|2|', groupId: 'g1', order: 0, createdAt: now, updatedAt: now },
  { id: 'd3', title: '別グループ', body: '- [ ] 確認', groupId: 'g2', order: 0, createdAt: now, updatedAt: now },
  { id: 'd4', title: '未分類', body: '', groupId: null, order: 0, createdAt: now, updatedAt: now },
] });

test('Markdown原文・改行・関連グループ・日時・順序をJSONバックアップで往復し、DB更新番号は持ち出さない', () => {
  const source = fixture(); const before = structuredClone(source);
  const backup = createMarkdownBackup(source, now);
  const restored = parseMarkdownBackup(JSON.parse(JSON.stringify(backup)));
  assert.equal(restored.kind, 'markdown-editor');
  assert.deepEqual(restored.data, { ...source, revision: 0 });
  assert.equal(restored.data.documents[0].body, source.documents[0].body);
  assert.deepEqual(source, before);
  restored.data.documents[0].body = '変更';
  assert.deepEqual(source, before);
});

test('不正スキーマ・ID重複・所属先・並び順・色・日時・異種バックアップは拒否し元データを変更しない', () => {
  const source = fixture(); const before = structuredClone(source);
  const bad: unknown[] = [null, [], {}, { ...source, schemaVersion: 2 }, { ...source, revision: -1 },
    { ...source, documents: [...source.documents, source.documents[0]] },
    { ...source, groups: [...source.groups, source.groups[0]] },
    { ...source, groups: source.groups.map(g => ({ ...g, color: 'red' })) },
    { ...source, documents: [{ ...source.documents[0], groupId: 'missing' }] },
    { ...source, documents: [{ ...source.documents[0], order: NaN }] },
    { ...source, documents: [{ ...source.documents[0], createdAt: 'yesterday' }] },
    { ...source, documents: [{ ...source.documents[0], createdAt: '2026-02-31T00:00:00Z' }] },
    { ...source, documents: [{ ...source.documents[0], updatedAt: '2025-01-01T00:00:00Z' }] },
  ];
  for (const value of bad) assert.throws(() => parseMarkdownSnapshot(value));
  assert.throws(() => parseMarkdownBackup({ ...createMarkdownBackup(source), kind: 'memos' }));
  assert.throws(() => parseMarkdownBackup({ ...createMarkdownBackup(source), version: 2 }));
  assert.deepEqual(source, before);
});

test('本文の制限はUTF-8バイト数で判定し、1MB境界と日本語を正しく扱う', () => {
  const source = fixture();
  assert.equal(parseMarkdownSnapshot({ ...source, documents: [{ ...source.documents[0], body: 'a'.repeat(MAX_MARKDOWN_BODY_BYTES) }] }).documents[0].body.length, MAX_MARKDOWN_BODY_BYTES);
  assert.throws(() => parseMarkdownSnapshot({ ...source, documents: [{ ...source.documents[0], body: 'a'.repeat(MAX_MARKDOWN_BODY_BYTES + 1) }] }));
  assert.throws(() => parseMarkdownSnapshot({ ...source, documents: [{ ...source.documents[0], body: 'あ'.repeat(333334) }] }));
});

test('グループ名は表記揺れを含む重複を拒否し、グループ削除では全配下文書を未分類へ保持', () => {
  const source = fixture(); const before = structuredClone(source);
  assert.throws(() => validateMarkdownGroupName('ＡＷＳ', source.groups));
  assert.equal(validateMarkdownGroupName('AWS', source.groups, 'g1'), 'AWS');
  const next = removeMarkdownGroup(source, 'g1');
  assert.deepEqual(next.groups.map(g => g.id), ['g2']);
  assert.equal(next.documents.length, source.documents.length);
  assert.equal(next.documents.find(d => d.id === 'd1')?.groupId, null);
  assert.equal(next.documents.find(d => d.id === 'd1')?.body, source.documents[0].body);
  assert.equal(next.documents.find(d => d.id === 'd2')?.order, 1);
  assert.equal(next.documents.find(d => d.id === 'd1')?.order, 2);
  assert.deepEqual(next.documents.find(d => d.id === 'd3'), source.documents[2]);
  assert.deepEqual(source, before);
});

test('文書・グループの並び替えは対象の順序だけを変え本文・日時・他グループを保持', () => {
  const source = fixture(); const before = structuredClone(source);
  const next = moveMarkdownDocument(source, 'd1', -1);
  assert.equal(next.documents.find(d => d.id === 'd1')?.order, 0);
  assert.equal(next.documents.find(d => d.id === 'd2')?.order, 1);
  assert.deepEqual(next.documents.find(d => d.id === 'd3'), source.documents[2]);
  for (const item of next.documents) assert.deepEqual({ ...item, order: 0 }, { ...source.documents.find(d => d.id === item.id), order: 0 });
  assert.deepEqual(moveMarkdownGroup(source, 'g2', -1).groups.map(g => g.id), ['g2', 'g1']);
  assert.equal(moveMarkdownDocument(source, 'd2', -1).documents.find(d => d.id === 'd2')?.order, 0);
  assert.throws(() => moveMarkdownDocument(source, 'missing', 1));
  assert.deepEqual(source, before);
});

test('検索はタイトルと本文の部分一致・Unicode表記揺れを対象とし順序や元データを変更しない', () => {
  const source = fixture(); const before = structuredClone(source);
  assert.deepEqual(searchMarkdownDocuments(source, 'ｌａｍｂｄａ').map(d => d.id), ['d1']);
  assert.deepEqual(searchMarkdownDocuments(source, '日本語').map(d => d.id), ['d1']);
  assert.equal(searchMarkdownDocuments(source, '見つからない').length, 0);
  assert.equal(searchMarkdownDocuments(source, ' ').length, 4);
  assert.deepEqual(source, before);
});

test('MDの複数ファイル取り込みは同名でも新規IDを付けて既存文書を上書きしない', () => {
  const source = fixture(); const before = structuredClone(source); let sequence = 0;
  const next = importMarkdownFiles(source, [{ name: 'Lambda.md', body: '新しい内容\r\n' }, { name: '学習.markdown', body: '日本語\n' }], 'g1', now, () => `new-${sequence++}`);
  assert.equal(next.documents.length, 6);
  assert.equal(next.documents[0].body, source.documents[0].body);
  assert.deepEqual(next.documents.slice(-2).map(d => [d.id, d.title, d.groupId, d.body, d.order]), [['new-0', 'Lambda', 'g1', '新しい内容\r\n', 2], ['new-1', '学習', 'g1', '日本語\n', 3]]);
  assert.throws(() => importMarkdownFiles(source, [{ name: 'a.html', body: '' }], null));
  assert.throws(() => importMarkdownFiles(source, [{ name: 'a.md', body: '' }], 'absent'));
  assert.throws(() => importMarkdownFiles(source, [{ name: 'a.md', body: '' }], null, now, () => 'd1'));
  assert.deepEqual(source, before);
});

test('JSON復元は同じIDだけ更新してそれ以外を残し、不整合な復元は非破壊', () => {
  const source = fixture(); const before = structuredClone(source);
  const incoming = { ...emptyMarkdownSnapshot(), groups: [source.groups[0]], documents: [{ ...source.documents[0], body: '# 復元' }] };
  const next = mergeMarkdownSnapshots(source, incoming);
  assert.equal(next.revision, 4);
  assert.equal(next.documents.length, 4);
  assert.equal(next.documents.find(d => d.id === 'd1')?.body, '# 復元');
  assert.deepEqual(next.documents.find(d => d.id === 'd3'), source.documents[2]);
  assert.throws(() => mergeMarkdownSnapshots(source, { ...incoming, groups: [{ ...source.groups[0], id: 'another', name: 'AWS' }], documents: [] }));
  assert.deepEqual(source, before);
});

test('MDファイル名からパス・制御文字・危険な末尾を除去し拡張子を一度だけ付ける', () => {
  assert.equal(markdownFilename('手順書.markdown'), '手順書.md');
  assert.equal(markdownFilename('../秘密/README.md'), '.._秘密_README.md');
  assert.equal(markdownFilename('   '), '無題の文書.md');
  assert.equal(markdownFilename('a\u0000b:?. '), 'a_b__.md');
});

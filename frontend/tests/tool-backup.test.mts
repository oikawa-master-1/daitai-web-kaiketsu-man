import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backupCount, parseBackup, mergeMemoBackup } from '../src/lib/tool-backup.ts';
import { parseRecord, validDate } from '../src/lib/tool-models.ts';

const date = '2026-11-04T00:00:00.000Z';
const group = { id: 'group-1', name: '仕事', color: '#0753b8', order: 0 };
const memo = { id: 'memo-1', title: '確認', body: '<script>alert(1)</script>', groupId: group.id, createdAt: date, updatedAt: date };
const memoFile = () => ({ app: 'daitai-web-kaiketsu-man', version: 1, kind: 'memo', exportedAt: date, data: { memos: [memo], groups: [group] } });

test('別ツール・未知版・壊れた記録をインポートしない', () => {
  assert.throws(() => parseBackup(memoFile(), 'calendar'));
  assert.throws(() => parseBackup({ ...memoFile(), version: 2 }, 'memo'));
  assert.throws(() => parseBackup({ ...memoFile(), data: { memos: [{ ...memo, body: 100 }], groups: [] } }, 'memo'));
  assert.throws(() => parseBackup({ ...memoFile(), data: { memos: [memo, memo], groups: [] } }, 'memo'));
  assert.throws(() => parseRecord('memos', { ...memo, title: '', body: '  ' }));
  assert.throws(() => parseRecord('memos', { ...memo, title: 'あ'.repeat(121) }));
  assert.throws(() => parseRecord('memos', { ...memo, body: 'あ'.repeat(100001) }));
  assert.throws(() => parseBackup({ ...memoFile(), data: { memos: [], groups: [{ ...group, color: 'url(javascript:1)' }] } }, 'memo'));
});

test('任意のHTML文字列は文字列として保持し、同名グループを統合する', () => {
  const backup = parseBackup(memoFile(), 'memo');
  assert.equal(backup.kind, 'memo');
  if (backup.kind !== 'memo') throw new Error('unexpected kind');
  const merged = mergeMemoBackup(backup, [{ ...group, id: 'existing-group' }]);
  assert.deepEqual(merged.groups, []);
  assert.equal(merged.memos[0].groupId, 'existing-group');
  assert.equal(merged.memos[0].body, memo.body);
  assert.equal(backup.data.memos[0].groupId, group.id);
});

test('日付の実在性・不正時間・休憩超過を検証する', () => {
  assert.equal(validDate('2024-02-29'), true);
  assert.equal(validDate('2026-02-29'), false);
  assert.equal(validDate('2026-13-01'), false);
  const entry = { id: '2026-11-04', title: '', start: '09:00', end: '18:00', breakMinutes: 60, nextDay: false, note: '', updatedAt: date };
  assert.equal(parseRecord('calendar', entry).breakMinutes, 60);
  for (const invalid of [{ ...entry, end: '08:00' }, { ...entry, start: '25:00' }, { ...entry, breakMinutes: 600 }, { ...entry, note: 'あ'.repeat(201) }, { ...entry, breakMinutes: NaN }]) assert.throws(() => parseRecord('calendar', invalid));
  assert.doesNotThrow(() => parseRecord('calendar', { ...entry, start: '22:00', end: '02:00', nextDay: true }));
});

test('カレンダーの旧JSONとステッカーだけの記録を読み込み、追加順と元データを保持する', () => {
  const legacy = { id: '2026-11-04', title: '予定', start: '', end: '', breakMinutes: 0, nextDay: false, note: '', updatedAt: date };
  const entry = { ...legacy, id: '2026-11-05', title: '', stickers: ['study', 'office', 'meeting'] };
  const source = { app: 'daitai-web-kaiketsu-man', version: 1, kind: 'calendar', exportedAt: date, data: { entries: [legacy, entry] } };
  const before = structuredClone(source);
  const backup = parseBackup(source, 'calendar');
  if (backup.kind !== 'calendar') throw new Error('unexpected kind');
  assert.deepEqual(backup.data.entries, [legacy, entry]);
  assert.notEqual(backup.data.entries[1].stickers, entry.stickers);
  assert.deepEqual(parseBackup(JSON.parse(JSON.stringify(backup)), 'calendar'), backup);
  for (const stickers of [[], ['office', 'office'], ['unknown'], ['office', 'home', 'meeting', 'study'], null]) {
    assert.throws(() => parseBackup({ ...source, data: { entries: [{ ...entry, stickers }] } }, 'calendar'));
  }
  assert.deepEqual(source, before);
});

test('同ID・異名グループの読み込みで既存メモの分類を変えない', () => {
  const backup = parseBackup({ ...memoFile(), data: { memos: [memo], groups: [{ ...group, name: '個人' }, { ...group, id: 'group-2', name: '仕事' }] } }, 'memo');
  if (backup.kind !== 'memo') throw new Error('unexpected kind');
  const existing = [{ ...group }];
  assert.throws(() => mergeMemoBackup(backup, existing), /同じID/);
  assert.deepEqual(existing, [group]);
});

test('収支・複数正解問題のバックアップは種類を区別し、金額・正解集合を保持する', () => {
  const base = { app: 'daitai-web-kaiketsu-man', version: 1, exportedAt: date };
  const expense = { ...base, kind: 'expense', data: { entries: [{ id: 'e1', date: '2026-11-04', kind: 'expense', amount: 1250, category: '食費', note: '', createdAt: date, updatedAt: date }] } };
  const result = parseBackup(expense, 'expense');
  assert.equal(result.kind, 'expense');
  assert.equal(backupCount(result), 1);
  if (result.kind === 'expense') assert.equal(result.data.entries[0].amount, 1250);
  assert.throws(() => parseBackup(expense, 'study'));
  assert.throws(() => parseBackup({ ...expense, data: { entries: [...expense.data.entries, ...expense.data.entries] } }, 'expense'));
  assert.throws(() => parseBackup({ ...expense, data: { entries: [{ ...expense.data.entries[0], amount: 1.5 }] } }, 'expense'));
  const question = { id: 'q1', category: '確認', prompt: '正しい選択肢', choices: Array.from({ length: 4 }, (_, i) => ({ id: `c${i}`, text: `項目${i}`, explanation: '', isCorrect: i < 2 })), explanation: '', createdAt: date, updatedAt: date };
  const study = parseBackup({ ...base, kind: 'study', data: { questions: [question] } }, 'study');
  assert.equal(backupCount(study), 1);
  if (study.kind === 'study') assert.deepEqual(study.data.questions[0].choices.map(c => c.isCorrect), [true,true,false,false]);
  assert.throws(() => parseBackup({ ...base, kind: 'study', data: { questions: [{ ...question, choices: [] }] } }, 'study'));
  assert.equal(parseBackup(memoFile(), 'memo').kind, 'memo');
});

test('収支バックアップの旧形式は予算を変更せず、新形式は未設定と設定を区別する', () => {
  const base = { app: 'daitai-web-kaiketsu-man', version: 1, kind: 'expense', exportedAt: date };
  const oldFile = { ...base, data: { entries: [] } };
  const currentBudget = { id: 'monthly-budget', amount: 100000, updatedAt: date };
  const before = structuredClone(currentBudget);
  const old = parseBackup(oldFile, 'expense');
  if (old.kind !== 'expense') throw new Error('unexpected kind');
  assert.equal(Object.hasOwn(old.data, 'budget'), false);
  assert.deepEqual(currentBudget, before);
  const unset = parseBackup({ ...base, data: { entries: [], budget: null } }, 'expense');
  if (unset.kind !== 'expense') throw new Error('unexpected kind');
  assert.equal(Object.hasOwn(unset.data, 'budget'), true);
  assert.equal(unset.data.budget, null);
  const configured = parseBackup({ ...base, data: { entries: [], budget: currentBudget } }, 'expense');
  if (configured.kind !== 'expense') throw new Error('unexpected kind');
  assert.deepEqual(configured.data.budget, currentBudget);
  assert.equal(backupCount(configured), 0);
  for (const budget of [undefined, {}, [], { ...currentBudget, id: 'other' }, { ...currentBudget, amount: 0 }, { ...currentBudget, amount: 1.5 }, { ...currentBudget, updatedAt: '2026-02-30T00:00:00Z' }]) {
    assert.throws(() => parseBackup({ ...base, data: { entries: [], budget } }, 'expense'));
  }
  assert.deepEqual(oldFile, { ...base, data: { entries: [] } });
  assert.deepEqual(currentBudget, before);
});

test('メモの旧バックアップは順序なしで読み込み、新形式の順序は書出・同名グループ統合後も保持する', () => {
  const legacy = parseBackup(memoFile(), 'memo');
  if (legacy.kind !== 'memo') throw new Error('unexpected kind');
  assert.equal(Object.hasOwn(legacy.data.memos[0], 'order'), false);
  const source = { ...memoFile(), data: { memos: [{ ...memo, order: 0 }, { ...memo, id: 'memo-2', order: Number.MAX_SAFE_INTEGER }], groups: [group] } };
  const before = structuredClone(source);
  const backup = parseBackup(JSON.parse(JSON.stringify(source)), 'memo');
  if (backup.kind !== 'memo') throw new Error('unexpected kind');
  assert.deepEqual(backup.data.memos.map(record => record.order), [0, Number.MAX_SAFE_INTEGER]);
  const merged = mergeMemoBackup(backup, [{ ...group, id: 'existing-group' }]);
  assert.deepEqual(merged.memos.map(record => record.order), [0, Number.MAX_SAFE_INTEGER]);
  assert.deepEqual(merged.memos.map(record => record.groupId), ['existing-group', 'existing-group']);
  assert.deepEqual(JSON.parse(JSON.stringify(backup)).data.memos.map((record: { order: number }) => record.order), [0, Number.MAX_SAFE_INTEGER]);
  for (const order of [null, '0', -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => parseBackup({ ...memoFile(), data: { memos: [{ ...memo, order }], groups: [group] } }, 'memo'));
  }
  assert.deepEqual(source, before);
});

test('学習の旧JSONとカテゴリ・復習ID付きJSONを互換に読み込む', () => {
  const question = {
    id: 'q1', category: 'AWS', prompt: '問題', explanation: '', createdAt: date, updatedAt: date,
    choices: [{ id: 'a', text: 'A', isCorrect: true, explanation: '' }, { id: 'b', text: 'B', isCorrect: false, explanation: '' }],
    extra: { source: 'example' },
  };
  const old = { app: 'daitai-web-kaiketsu-man', version: 1, kind: 'study', exportedAt: date, data: { questions: [question] } };
  const oldParsed = parseBackup(old, 'study');
  assert.equal(oldParsed.kind, 'study');
  if (oldParsed.kind !== 'study') throw new Error('unexpected kind');
  assert.equal(Object.hasOwn(oldParsed.data, 'review'), false);
  assert.deepEqual(oldParsed.data.questions[0].extra, { source: 'example' });
  const next = { ...old, data: { ...old.data, categories: [{ id: 'c1', name: 'AWS' }], review: [{ id: 'q1', updatedAt: date }] } };
  const parsed = parseBackup(next, 'study');
  assert.equal(parsed.kind, 'study');
  if (parsed.kind !== 'study') throw new Error('unexpected kind');
  assert.deepEqual(parsed.data.categories, next.data.categories);
  assert.deepEqual(parsed.data.review, next.data.review);
  assert.throws(() => parseBackup({ ...next, data: { ...next.data, categories: [{ id: 'c1', name: 'AWS' }, { id: 'c2', name: 'ＡＷＳ' }] } }, 'study'), /カテゴリ/);
  assert.throws(() => parseBackup({ ...next, data: { ...next.data, review: [{ id: 'q1', updatedAt: 'bad' }] } }, 'study'));
  assert.deepEqual(next.data.questions[0].extra, { source: 'example' });
});

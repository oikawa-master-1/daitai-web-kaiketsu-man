import test from 'node:test';
import assert from 'node:assert/strict';
import { canAutosaveMemo, effectiveMemoOrder, getMemoDraftError, getNextMemoOrder, moveMemo, sortMemos, validateMemoGroupName } from '../src/lib/memo-utils.ts';
import type { MemoRecord } from '../src/lib/tool-models.ts';

const oldTime = '2026-11-04T00:00:00.000Z';
const newTime = '2026-11-05T00:00:00.000Z';
const memo = (id: string, order?: number): MemoRecord => ({ id, title: id, body: `本文${id}`, groupId: 'group-1', createdAt: oldTime, updatedAt: oldTime, ...(order === undefined ? {} : { order }) });

test('同じグループのメモは保存順で表示し、選択やタイトル・本文・更新日時で並び替えない', () => {
  const bucket = [memo('third', 2), memo('first', 0), memo('second', 1)];
  const before = structuredClone(bucket); bucket.forEach(Object.freeze); Object.freeze(bucket);
  assert.deepEqual(sortMemos(bucket).map(record => record.id), ['first', 'second', 'third']);
  const edited = bucket.map(record => record.id === 'first' ? { ...record, title: '変更後', body: '本文も変更', updatedAt: newTime } : record);
  assert.deepEqual(sortMemos(edited).map(record => record.id), ['first', 'second', 'third']);
  assert.deepEqual(sortMemos(sortMemos(bucket)).map(record => record.id), ['first', 'second', 'third']);
  assert.deepEqual(bucket, before);
});

test('並び順のない旧メモは作成日時の実時間順・同時刻ID順で安定する', () => {
  const bucket = [{ ...memo('new'), createdAt: newTime }, memo('b'), { ...memo('a'), createdAt: '2026-11-04T09:00:00+09:00', updatedAt: newTime }];
  assert.deepEqual(sortMemos(bucket).map(record => record.id), ['a', 'b', 'new']);
  assert.equal(effectiveMemoOrder(bucket[0]), Date.parse(newTime));
  assert.equal(Object.hasOwn(sortMemos(bucket)[0], 'order'), false);
  assert.deepEqual(sortMemos([]), []);
});

test('新規・別グループからの追加は新旧の並び順を越えた末尾を採番する', () => {
  assert.equal(getNextMemoOrder([]), 0);
  assert.equal(getNextMemoOrder([memo('a', 0), memo('b', 5)]), 6);
  const destination = [memo('legacy'), memo('explicit', 3)];
  const appended = { ...memo('moved'), order: getNextMemoOrder(destination) };
  assert.equal(appended.order, Date.parse(oldTime) + 1);
  assert.deepEqual(sortMemos([...destination, appended]).map(record => record.id), ['explicit', 'legacy', 'moved']);
  assert.equal(getNextMemoOrder([{ ...memo('old'), createdAt: '1900-01-01T00:00:00Z' }]), 0);
});

test('上下移動は対象グループだけを入れ替え、本文・日時を変えず永続化できる順序を返す', () => {
  const bucket = [memo('a'), { ...memo('b'), createdAt: newTime }, memo('c', 1)];
  const before = structuredClone(bucket); bucket.forEach(Object.freeze); Object.freeze(bucket);
  assert.deepEqual(sortMemos(bucket).map(record => record.id), ['c', 'a', 'b']);
  const moved = moveMemo(bucket, 'b', -1);
  assert.deepEqual(moved.map(record => record.id), ['c', 'b', 'a']);
  assert.deepEqual(moved.map(record => record.order), [0, 1, 2]);
  for (const record of moved) {
    const { order, ...rest } = record;
    const { order: previousOrder, ...original } = before.find(item => item.id === record.id)!;
    assert.deepEqual(rest, original);
  }
  assert.deepEqual(sortMemos(JSON.parse(JSON.stringify(moved))).map(record => record.id), ['c', 'b', 'a']);
  assert.deepEqual(moveMemo(moved, 'b', 1).map(record => record.id), ['c', 'a', 'b']);
  assert.deepEqual(bucket, before);
});

test('先頭の上移動・末尾の下移動は採番も内容も変更しない', () => {
  const bucket = [memo('a', 5), memo('b', 9)];
  assert.deepEqual(moveMemo(bucket, 'a', -1), bucket);
  assert.deepEqual(moveMemo(bucket, 'b', 1), bucket);
  assert.deepEqual(moveMemo([memo('only')], 'only', 1), [memo('only')]);
});

test('不正な順序・重複ID・不明ID・方向と採番オーバーフローを拒否する', () => {
  for (const order of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => sortMemos([memo('a', order)]));
  assert.throws(() => sortMemos([{ ...memo('a'), createdAt: 'invalid' }]));
  assert.throws(() => moveMemo([memo('a', 0), memo('a', 1)], 'a', 1));
  assert.throws(() => moveMemo([memo('a')], 'unknown', 1));
  assert.throws(() => moveMemo([memo('a')], 'a', 0 as 1));
  assert.equal(getNextMemoOrder([memo('a', Number.MAX_SAFE_INTEGER - 1)]), Number.MAX_SAFE_INTEGER);
  assert.throws(() => getNextMemoOrder([memo('a', Number.MAX_SAFE_INTEGER)]));
});

test('グループ名は追加・改名共通で前後空白と1〜40文字を検証する', () => {
  assert.equal(validateMemoGroupName('  仕事  ', []), '仕事');
  assert.equal(validateMemoGroupName('あ', []), 'あ');
  assert.equal(validateMemoGroupName('あ'.repeat(40), []), 'あ'.repeat(40));
  for (const name of ['', ' \t\n　 ', 'あ'.repeat(41)]) assert.throws(() => validateMemoGroupName(name, []));
});

test('グループ名の重複は全半角・大小文字・連続空白を揃え、自分以外と照合する', () => {
  const groups = [{ id: 'work', name: 'ＡＰＩ  メモ', color: '#4778b5', order: 0 }, { id: 'home', name: '家庭', color: '#8293a6', order: 1 }];
  const before = structuredClone(groups); groups.forEach(Object.freeze); Object.freeze(groups);
  for (const name of ['api メモ', ' API\t メモ ', 'Ａｐｉ　メモ']) assert.throws(() => validateMemoGroupName(name, groups));
  assert.equal(validateMemoGroupName('api メモ', groups, 'work'), 'api メモ');
  assert.throws(() => validateMemoGroupName('家庭', groups, 'work'));
  assert.equal(validateMemoGroupName('別の名前', groups), '別の名前');
  assert.deepEqual(groups, before);
});

test('メモ下書きはタイトルか本文が必要で、双方の文字数上限を保存前に検証する', () => {
  assert.equal(getMemoDraftError({ title: '確認', body: '' }), null);
  assert.equal(getMemoDraftError({ title: '', body: ' 本文\n' }), null);
  assert.equal(getMemoDraftError({ title: 'あ'.repeat(120), body: 'い'.repeat(100000) }), null);
  for (const draft of [{ title: '', body: '' }, { title: '　 \t', body: '\r\n ' }, { title: 'あ'.repeat(121), body: '' }, { title: '', body: 'い'.repeat(100001) }]) assert.equal(typeof getMemoDraftError(draft), 'string');
  const original = { title: ' 前後空白 ', body: '\n本文\n' };
  const before = structuredClone(original); Object.freeze(original);
  assert.equal(getMemoDraftError(original), null);
  assert.deepEqual(original, before);
});

test('10分自動保存の対象は有効な変更下書きだけで、処理中・保存不可・競合を除外する', () => {
  const draft = Object.freeze({ title: '追記', body: '残したい内容' });
  const state = Object.freeze({ draft, dirty: true, busy: false, unavailable: false, conflict: false });
  const before = structuredClone(state);
  assert.equal(canAutosaveMemo(state), true);
  assert.equal(canAutosaveMemo({ ...state, draft: { title: '', body: '本文のみ' } }), true);
  for (const blocked of [{ draft: null }, { dirty: false }, { busy: true }, { unavailable: true }, { conflict: true }, { draft: { title: '', body: ' \n　' } }, { draft: { title: 'あ'.repeat(121), body: '本文' } }, { draft: { title: '有効タイトル', body: 'い'.repeat(100001) } }]) assert.equal(canAutosaveMemo({ ...state, ...blocked }), false);
  assert.deepEqual(state, before);
});

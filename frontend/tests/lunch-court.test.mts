import assert from 'node:assert/strict';
import test from 'node:test';
import { decideLunch, lunchCaseError, MAX_LUNCH_NAME, MAX_LUNCH_REASON } from '../src/lib/lunch-court.ts';

test('抽選の境界で候補を切り替え、元データを保持する', () => {
  const ramen = Object.freeze({ name: ' ラーメン ', reason: ' 温まる ' });
  const meal = Object.freeze({ name: '定食', reason: '' });
  const candidates = [ramen, meal] as const;
  assert.deepEqual(decideLunch(candidates, () => 0.499), { name: 'ラーメン', reason: '温まる' });
  assert.deepEqual(decideLunch(candidates, () => 0.5), meal);
  assert.deepEqual(ramen, { name: ' ラーメン ', reason: ' 温まる ' });
});

test('空欄と正規化で一致する候補を拒否する', () => {
  const candidate = { name: 'A定食', reason: '' };
  assert.throws(() => decideLunch([candidate, { name: '  ', reason: '' }]), /候補名/);
  assert.throws(() => decideLunch([candidate, { name: 'ａ定食 ', reason: '理由' }]), /異なる候補/);
});

test('5件を均等に抽選し、候補数の上下限を超えると拒否する', () => {
  const candidates = Object.freeze(['ラーメン', '定食', 'カレー', 'そば', 'サンドイッチ'].map((name, index) => (
    Object.freeze({ name, reason: '推し'.repeat(index) })
  )));
  assert.throws(() => decideLunch(candidates.slice(0, 1)), /2〜5件/);
  assert.throws(() => decideLunch([...candidates, { name: '牛丼', reason: '' }]), /2〜5件/);
  for (const [index, candidate] of candidates.entries()) {
    assert.deepEqual(decideLunch(candidates, () => index / 5), candidate);
    assert.deepEqual(decideLunch(candidates, () => (index + 1) / 5 - 0.0001), candidate);
  }
});

test('候補名と推しポイントの上限を確認する', () => {
  const candidate = { name: '麺'.repeat(MAX_LUNCH_NAME), reason: '辛'.repeat(MAX_LUNCH_REASON) };
  const other = { name: '定食', reason: '' };
  assert.equal(lunchCaseError([candidate, other]), null);
  assert.match(lunchCaseError([{ ...candidate, name: candidate.name + '麺' }, other]) ?? '', /40文字/);
  assert.match(lunchCaseError([candidate, { ...other, reason: candidate.reason + '辛' }]) ?? '', /120文字/);
});

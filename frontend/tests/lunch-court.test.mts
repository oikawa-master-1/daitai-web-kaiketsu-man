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
  assert.throws(() => decideLunch([candidate, { name: '  ', reason: '' }]), /候補名を2つ/);
  assert.throws(() => decideLunch([candidate, { name: 'ａ定食 ', reason: '理由' }]), /異なる候補/);
});

test('候補名と推しポイントの上限を確認する', () => {
  const candidate = { name: '麺'.repeat(MAX_LUNCH_NAME), reason: '辛'.repeat(MAX_LUNCH_REASON) };
  const other = { name: '定食', reason: '' };
  assert.equal(lunchCaseError([candidate, other]), null);
  assert.match(lunchCaseError([{ ...candidate, name: candidate.name + '麺' }, other]) ?? '', /40文字/);
  assert.match(lunchCaseError([candidate, { ...other, reason: candidate.reason + '辛' }]) ?? '', /120文字/);
});

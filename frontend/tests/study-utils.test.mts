import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStudyQuestion, gradeAnswer, getStudyCategories, type StudyQuestion } from '../src/lib/study-utils.ts';
const question = (): StudyQuestion => ({ id: 'q1', category: 'JavaScript', prompt: '正しいものを選択', choices: Array.from({ length: 4 }, (_, i) => ({ id: `c${i}`, text: `選択肢${i}`, explanation: '', isCorrect: i < 2 })), explanation: '', createdAt: '2026-11-04T00:00:00Z', updatedAt: '2026-11-04T00:00:00Z' });
test('4〜6選択肢と正解が1つ以上必要', () => {
  for (const count of [4, 5, 6]) { const q = question(); while (q.choices.length < count) q.choices.push({ ...q.choices[0], id: `c${q.choices.length}` }); assert.equal(parseStudyQuestion(q).choices.length, count); }
  for (const count of [0, 3, 7]) { const q = question(); q.choices = Array.from({ length: count }, (_, i) => ({ ...q.choices[0], id: `c${i}` })); assert.throws(() => parseStudyQuestion(q)); }
  const q = question(); q.choices.forEach(c => c.isCorrect = false); assert.throws(() => parseStudyQuestion(q), /正解/);
});
test('必須空白、上限と重複ID、壊れたレコードを拒否', () => {
  for (const value of [null, [], {}, { ...question(), category: ' ' }, { ...question(), prompt: '\n' }, { ...question(), category: 'a'.repeat(41) }, { ...question(), prompt: 'a'.repeat(5001) }, { ...question(), explanation: 'a'.repeat(5001) }, { ...question(), updatedAt: 'no-date' }]) assert.throws(() => parseStudyQuestion(value));
  for (const patch of [{ text: ' ' }, { text: 'a'.repeat(1001) }, { explanation: 'a'.repeat(3001) }, { isCorrect: 'true' }, { id: 'c1' }]) { const q = question(); Object.assign(q.choices[0], patch); assert.throws(() => parseStudyQuestion(q)); }
  const q = question(); q.category = 'a'.repeat(40); q.prompt = 'a'.repeat(5000); q.explanation = 'a'.repeat(5000); q.choices[0].text = 'a'.repeat(1000); q.choices[0].explanation = 'a'.repeat(3000); assert.equal(parseStudyQuestion(q).prompt.length, 5000);
});
test('複数正解は順不同の完全一致のみ、未知と重複は拒否', () => {
  assert.equal(gradeAnswer(question(), ['c1', 'c0']), true);
  for (const ids of [[], ['c0'], ['c0', 'c1', 'c2'], ['c2', 'c3']]) assert.equal(gradeAnswer(question(), ids), false);
  assert.throws(() => gradeAnswer(question(), ['unknown'])); assert.throws(() => gradeAnswer(question(), ['c0', 'c0']));
});
test('カテゴリは空白を除去して重複なく抽出', () => {
  assert.deepEqual(getStudyCategories([{ ...question(), category: ' B ' }, { ...question(), category: 'A' }, { ...question(), category: 'B' }]), ['A', 'B']);
  assert.deepEqual(getStudyCategories([]), []);
});

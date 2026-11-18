import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStudyQuestion, gradeAnswer, getStudyCategories, validateStudyCategoryName, parseStudyCategory, parseStudyReview, selectStudyQuestions, type StudyQuestion } from '../src/lib/study-utils.ts';
const question = (): StudyQuestion => ({ id: 'q1', category: 'JavaScript', prompt: '正しいものを選択', choices: Array.from({ length: 4 }, (_, i) => ({ id: `c${i}`, text: `選択肢${i}`, explanation: '', isCorrect: i < 2 })), explanation: '', createdAt: '2026-11-04T00:00:00Z', updatedAt: '2026-11-04T00:00:00Z' });
test('2〜10選択肢と正解が1つ以上必要', () => {
  for (const count of [2, 4, 6, 10]) { const q = question(); q.choices = q.choices.slice(0, count); while (q.choices.length < count) q.choices.push({ ...q.choices[0], id: `c${q.choices.length}` }); assert.equal(parseStudyQuestion(q).choices.length, count); }
  for (const count of [0, 1, 11]) { const q = question(); q.choices = Array.from({ length: count }, (_, i) => ({ ...q.choices[0], id: `c${i}` })); assert.throws(() => parseStudyQuestion(q)); }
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


test('保存済みの追加属性・複数正解と改行、任意解説を保持する', () => {
  const original = { ...question(), prompt: '問題\n続き', source: { course: 'sample' }, choices: question().choices.map(choice => ({ ...choice, label: '元属性' })) };
  const parsed = parseStudyQuestion(original);
  assert.equal(parsed.prompt, '問題\n続き');
  assert.deepEqual(parsed.source, { course: 'sample' });
  assert.equal(parsed.choices[0].label, '元属性');
  assert.equal(parsed.choices.filter(choice => choice.isCorrect).length, 2);
  const missing = { ...original, explanation: undefined, choices: original.choices.map(choice => ({ ...choice, explanation: undefined })) };
  assert.equal(parseStudyQuestion(missing).explanation, '');
  assert.equal(parseStudyQuestion(missing).choices[0].explanation, '');
  assert.equal(original.choices[0].explanation, '');
});

test('空のカテゴリも扱い、表記が同じカテゴリ名を拒否する', () => {
  assert.deepEqual(getStudyCategories([question()], [{ id: 'empty', name: '空カテゴリ' }]), ['JavaScript', '空カテゴリ']);
  assert.equal(validateStudyCategoryName('  AWS  ', ['JavaScript']), 'AWS');
  assert.throws(() => validateStudyCategoryName('ａｗｓ', ['AWS']), /同じ名前/);
  assert.equal(validateStudyCategoryName('JavaScript', ['JavaScript'], 'JavaScript'), 'JavaScript');
  assert.throws(() => validateStudyCategoryName(' ', []));
  assert.throws(() => parseStudyCategory({ id: 'c', name: 'x'.repeat(41) }));
  assert.deepEqual(parseStudyCategory({ id: 'c', name: ' AWS ' }), { id: 'c', name: 'AWS' });
  assert.throws(() => parseStudyReview({ id: 'q', updatedAt: 'invalid' }));
});

test('登録順と件数上限で出題し、シャッフルは重複・元配列変更を起こさない', () => {
  const source = Array.from({ length: 12 }, (_, index) => ({ ...question(), id: String(12 - index).padStart(2, '0'), createdAt: new Date(Date.UTC(2026, 0, 12 - index)).toISOString() }));
  const before = structuredClone(source);
  assert.equal(selectStudyQuestions(source, 10, false).length, 10);
  assert.deepEqual(selectStudyQuestions(source, 20, false).map(item => item.id), [...source].reverse().map(item => item.id));
  const shuffled = selectStudyQuestions(source, 'all', true, () => 0);
  assert.equal(new Set(shuffled.map(item => item.id)).size, 12);
  assert.notDeepEqual(shuffled.map(item => item.id), [...source].reverse().map(item => item.id));
  assert.deepEqual(source, before);
  assert.deepEqual(selectStudyQuestions([], 'all', true), []);
  assert.throws(() => selectStudyQuestions(source, 0, false));
});

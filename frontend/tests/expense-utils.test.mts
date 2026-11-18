import test from 'node:test';
import assert from 'node:assert/strict';
import { parseYen, parseExpenseRecord, monthlyExpenses, expenseTotals, categoryExpenses, formatYen, recentExpenseNotes } from '../src/lib/expense-utils.ts';
const time = '2026-11-04T00:00:00Z';
const entry = (id: string, amount: number, kind: 'income'|'expense' = 'expense', category = '食費', date = '2026-11-04') => ({ id, date, amount, kind, category, note: '', createdAt: time, updatedAt: time });

test('円は整数で扱い、空欄・小数・指数・負値・上限超過を丸めず拒否する', () => {
  assert.equal(parseYen(' 1200 '), 1200);
  assert.equal(parseYen('999999999'), 999999999);
  for (const bad of ['', ' ', '0', '-1', '1.1', '1e3', '1,000', '1000000000', 'NaN', '１２']) assert.throws(() => parseYen(bad));
  assert.equal(formatYen(-1250), '-1,250円');
});
test('入力・取込みを同じ制約で検証する', () => {
  assert.equal(parseExpenseRecord(entry('x', 100)).amount, 100);
  assert.doesNotThrow(() => parseExpenseRecord(entry('x', 100, 'expense', ' 食費 ', '2024-02-29')));
  for (const bad of [null, [], {...entry('x',100),date:'2026-02-29'}, {...entry('x',100),kind:'other'}, {...entry('x',100),amount:NaN}, {...entry('x',100),amount:0.1}, {...entry('x',100),category:' '}, {...entry('x',100),note:'あ'.repeat(201)}, {...entry('x',100),updatedAt:'yesterday'}]) assert.throws(() => parseExpenseRecord(bad));
});
test('月境界で絞り込み、収入・支出・差額を整数のまま合計する', () => {
  const records=[entry('a',3000,'income'),entry('b',1200),entry('c',800),entry('d',900,'expense','交通費','2026-12-01'),entry('e',777,'expense','食費','2025-11-04')];
  const before=records.map(x=>({...x}));
  const rows=monthlyExpenses(records,'2026-11');
  assert.equal(rows.length,3);
  assert.deepEqual(expenseTotals(rows),{income:3000,expense:2000,balance:1000});
  assert.deepEqual(expenseTotals([]),{income:0,expense:0,balance:0});
  assert.deepEqual(monthlyExpenses(records,'2026-13'),[]);
  assert.deepEqual(records,before);
});
test('カテゴリ別支出は収入を除外し、金額順にまとめる', () => {
  assert.deepEqual(categoryExpenses([entry('a',100),entry('b',200),entry('c',500,'income'),entry('d',600,'expense','交通費')]),[{category:'交通費',amount:600},{category:'食費',amount:300}]);
  assert.deepEqual(categoryExpenses([]),[]);
  assert.deepEqual(expenseTotals([entry('a',999999999),entry('b',999999999)]),{income:0,expense:1999999998,balance:-1999999998});
});

test('メモ候補は全月・カテゴリを対象に最新の利用日順で重複と空白を除く', () => {
  const records = [
    { ...entry('a', 100, 'expense', '固定費', '2026-10-01'), note: ' 回線料金 ' },
    { ...entry('b', 200, 'expense', '固定費', '2026-11-01'), note: '家賃' },
    { ...entry('c', 500, 'expense', 'その他', '2026-11-03'), note: '回線料金' },
    { ...entry('d', 500, 'expense', 'その他', '2026-11-04'), note: '備品' },
    { ...entry('e', 500, 'expense', '固定費', '2026-11-04'), note: '複数行\nのメモ' },
    entry('f', 500),
    { ...entry('g', 500), note: ' \t\n ' },
  ];
  const before = structuredClone(records);
  assert.deepEqual(recentExpenseNotes(records), ['備品', '複数行\nのメモ', '回線料金', '家賃']);
  assert.deepEqual(records, before);
  assert.deepEqual(recentExpenseNotes([]), []);
});

test('メモ候補は同日の更新日時順で、同日時は元の順序を保持し、表示前に件数を切り捨てない', () => {
  assert.deepEqual(recentExpenseNotes([
    { ...entry('a', 100), note: '先に登録' },
    { ...entry('b', 100), note: '後に更新', updatedAt: '2026-11-05T00:00:00Z' },
    { ...entry('c', 100), note: '同じ日時' },
  ]), ['後に更新', '先に登録', '同じ日時']);
  assert.equal(recentExpenseNotes(Array.from({ length: 13 }, (_, i) => ({
    ...entry(String(i), 100),
    note: String(i),
  }))).length, 13);
});

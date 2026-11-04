import test from 'node:test';
import assert from 'node:assert/strict';
import { budgetStatus, parseMonthlyBudget, recentMemos, upcomingCalendar, recentExpenses } from '../src/lib/dashboard-utils.ts';
import { parseRecord } from '../src/lib/tool-models.ts';
import type { MemoRecord, CalendarRecord } from '../src/lib/tool-models.ts';
import type { ExpenseRecord } from '../src/lib/expense-utils.ts';

const timestamp = '2026-11-05T00:00:00.000Z';
const budget = (amount = 100_000) => ({ id: 'monthly-budget' as const, amount, updatedAt: timestamp });
const expense = (id: string, amount: number, date = '2026-11-05', kind: ExpenseRecord['kind'] = 'expense', updatedAt = timestamp): ExpenseRecord => ({ id, amount, date, kind, updatedAt, createdAt: timestamp, category: '確認用', note: '' });
const memo = (id: string, updatedAt: string): MemoRecord => ({ id, updatedAt, createdAt: timestamp, title: id, body: '', groupId: null });
const calendar = (id: string, title = '予定', start = '', end = ''): CalendarRecord => ({ id, title, start, end, note: '確認メモ', breakMinutes: 0, nextDay: false, updatedAt: timestamp });

test('メモ直近3件は更新時刻の実時間順で、元の並びとレコードを変えない', () => {
  const records = [memo('a', '2026-11-05T09:00:00+09:00'), memo('b', '2026-11-05T00:30:00Z'), memo('c', '2026-11-06T00:00:00Z'), memo('d', '2026-11-07T00:00:00Z')];
  const original = structuredClone(records);
  records.forEach(Object.freeze); Object.freeze(records);
  assert.deepEqual(recentMemos(records).map(record => record.id), ['d', 'c', 'b']);
  assert.deepEqual(records, original);
  assert.deepEqual(recentMemos([]), []);
});

test('予定は今日を含む日付順で3件、過去とメモだけの記録を含めない', () => {
  const records = [calendar('2026-11-09'), calendar('2026-11-04'), calendar('2026-11-06', '  '), calendar('2026-11-07', '', '09:00', '10:00'), calendar('2026-11-05'), calendar('2026-11-08')];
  const original = structuredClone(records); Object.freeze(records);
  assert.deepEqual(upcomingCalendar(records, '2026-11-05').map(record => record.id), ['2026-11-05', '2026-11-07', '2026-11-08']);
  assert.deepEqual(upcomingCalendar(records, '2026-12-01'), []);
  assert.throws(() => upcomingCalendar(records, '2026-02-29'));
  assert.deepEqual(records, original);
});

test('支出は収入を除き、記録日→更新日時で直近3件を選び元配列を変更しない', () => {
  const records = [expense('old', 100, '2026-11-01'), expense('same-old', 100, '2026-11-05', 'expense', '2026-11-05T09:00:00+09:00'), expense('income', 100, '2026-11-07', 'income'), expense('same-new', 100, '2026-11-05', 'expense', '2026-11-05T00:30:00Z'), expense('latest', 100, '2026-11-06')];
  const original = structuredClone(records); Object.freeze(records);
  assert.deepEqual(recentExpenses(records).map(record => record.id), ['latest', 'same-new', 'same-old']);
  assert.deepEqual(recentExpenses([]), []);
  assert.deepEqual(records, original);
});

test('共通月予算は固定ID・正整数・実在するISO保存日時を検証する', () => {
  assert.deepEqual(parseMonthlyBudget(budget(1)), budget(1));
  assert.deepEqual(parseRecord('expense-settings', budget(999_999_999)), budget(999_999_999));
  assert.doesNotThrow(() => parseMonthlyBudget({ ...budget(), updatedAt: '2024-02-29T09:00:00+09:00' }));
  for (const value of [null, [], {}, { ...budget(), id: 'other' }, ...[0, -1, 1.5, NaN, Infinity, 1_000_000_000, '100'].map(amount => ({ ...budget(), amount })), ...['yesterday', '2026-11-05', '2026-02-29T00:00:00Z', '2026-11-05T25:00:00Z'].map(updatedAt => ({ ...budget(), updatedAt }))]) assert.throws(() => parseMonthlyBudget(value));
});

test('予算未設定・支出未記録は評価6段階と区別し、収入を支出として扱わない', () => {
  const unconfigured = budgetStatus([expense('one', 100)], null, '2026-11-05');
  assert.equal(unconfigured.status, 'no-budget'); assert.equal(unconfigured.level, null); assert.equal(unconfigured.budget, null); assert.equal(unconfigured.expense, 100);
  const empty = budgetStatus([expense('income', 5000, '2026-11-05', 'income')], budget(), '2026-11-05');
  assert.equal(empty.status, 'no-expenses'); assert.equal(empty.level, null); assert.equal(empty.usedRatio, 0); assert.equal(empty.paceRatio, 0);
});

test('6段階は50/85/115%の進捗境界と月予算80/100%の境界を正確に判定する', () => {
  // On Nov 15, the elapsed budget is exactly 50,000 yen.
  for (const [amount, level] of [[25000, 1], [25001, 2], [42500, 2], [42501, 3], [57500, 3], [57501, 4], [79999, 4], [80000, 5], [100000, 5], [100001, 6]]) {
    const result = budgetStatus([expense('one', amount)], budget(), '2026-11-15');
    assert.equal(result.status, 'rated'); assert.equal(result.level, level, `amount=${amount}`);
  }
  // Fixed monthly thresholds take precedence, even when the pace ratio is high.
  assert.equal(budgetStatus([expense('one', 80000)], budget(), '2026-11-01').level, 5);
  assert.equal(budgetStatus([expense('one', 100001)], budget(), '2026-11-30').level, 6);
});

test('閏月・月末・月初をカレンダー日で扱い、別月・別年・収入を合計から除く', () => {
  const records = [expense('leap', 1000, '2024-02-29'), expense('next', 4000, '2024-03-01'), expense('prev', 5000, '2024-01-31'), expense('last-year', 6000, '2023-02-28'), expense('income', 9000, '2024-02-29', 'income')];
  const before = structuredClone(records); Object.freeze(records);
  const leap = budgetStatus(records, budget(29000), '2024-02-29');
  assert.equal(leap.expense, 1000); assert.equal(leap.elapsedDays, 29); assert.equal(leap.daysInMonth, 29); assert.equal(leap.month, '2024-02'); assert.equal(leap.paceRatio, 1000 / 29000);
  assert.equal(budgetStatus([], budget(), '2026-02-28').daysInMonth, 28);
  const start = budgetStatus([expense('first', 1000, '2026-12-01')], budget(31000), '2026-12-01');
  assert.equal(start.daysInMonth, 31); assert.equal(start.elapsedDays, 1); assert.equal(start.paceRatio, 1); assert.equal(start.level, 3);
  assert.throws(() => budgetStatus(records, budget(), '2026-02-29'));
  assert.throws(() => budgetStatus(records, budget(), '2026-11-05T00:00:00Z'));
  assert.throws(() => budgetStatus([{ ...expense('broken', 100), amount: NaN }], budget(), '2026-11-05'));
  assert.deepEqual(records, before);
});

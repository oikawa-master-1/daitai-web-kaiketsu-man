import { isCalendarDate } from './calendar-utils.ts';
import { MAX_AMOUNT, parseExpenseRecord, type ExpenseRecord } from './expense-utils.ts';
import type { CalendarRecord, MemoRecord } from './tool-models.ts';

export type MonthlyBudgetRecord = { id: 'monthly-budget'; amount: number; updatedAt: string };
export type BudgetLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type BudgetStatus = {
  status: 'no-budget' | 'no-expenses' | 'rated';
  level: BudgetLevel | null;
  month: string;
  expense: number;
  budget: number | null;
  elapsedDays: number;
  daysInMonth: number;
  paceRatio: number | null;
  usedRatio: number | null;
};

export function parseMonthlyBudget(value: unknown): MonthlyBudgetRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('月予算の形式が正しくありません。');
  const source = value as Record<string, unknown>;
  if (source.id !== 'monthly-budget') throw new Error('月予算のIDが正しくありません。');
  if (typeof source.amount !== 'number' || !Number.isSafeInteger(source.amount) || source.amount < 1 || source.amount > MAX_AMOUNT) throw new Error('月予算は1〜999,999,999円の整数で入力してください。');
  if (typeof source.updatedAt !== 'string' || source.updatedAt.length > 40 || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(source.updatedAt) || !isCalendarDate(source.updatedAt.slice(0, 10)) || !Number.isFinite(Date.parse(source.updatedAt))) throw new Error('月予算の保存日時が正しくありません。');
  return { id: 'monthly-budget', amount: source.amount, updatedAt: source.updatedAt };
}

export function recentMemos(records: readonly MemoRecord[]): MemoRecord[] {
  return [...records].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.id.localeCompare(b.id)).slice(0, 3);
}

export function upcomingCalendar(records: readonly CalendarRecord[], today: string): CalendarRecord[] {
  if (!isCalendarDate(today)) throw new Error('今日の日付が正しくありません。');
  return records.filter(record => record.id >= today && (record.title.trim() || record.start || record.end))
    .sort((a, b) => a.id.localeCompare(b.id)).slice(0, 3);
}

export function recentExpenses(records: readonly ExpenseRecord[]): ExpenseRecord[] {
  return records.filter(record => record.kind === 'expense')
    .sort((a, b) => b.date.localeCompare(a.date) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.id.localeCompare(b.id)).slice(0, 3);
}

// The caller supplies the user's local calendar date, never a UTC ISO date slice.
// This describes recorded spending against a recurring monthly budget, not a bank balance.
export function budgetStatus(records: readonly ExpenseRecord[], budget: MonthlyBudgetRecord | null, today: string): BudgetStatus {
  if (!isCalendarDate(today)) throw new Error('今日の日付が正しくありません。');
  const [year, monthNumber, elapsedDays] = today.split('-').map(Number);
  const last = new Date(0);
  last.setFullYear(year, monthNumber, 0);
  last.setHours(12, 0, 0, 0);
  const daysInMonth = last.getDate();
  const month = today.slice(0, 7);
  let expense = 0;
  for (const record of records) if (record.kind === 'expense' && record.date.startsWith(`${month}-`)) {
    parseExpenseRecord(record);
    expense += record.amount;
    if (!Number.isSafeInteger(expense)) throw new Error('月の支出合計が安全に扱える整数の範囲を超えています。');
  }
  const amount = budget === null ? null : parseMonthlyBudget(budget).amount;
  const common = { month, expense, budget: amount, elapsedDays, daysInMonth };
  if (amount === null) return { ...common, status: 'no-budget', level: null, paceRatio: null, usedRatio: null };
  const usedRatio = expense / amount;
  const paceRatio = expense * daysInMonth / (amount * elapsedDays);
  if (expense === 0) return { ...common, status: 'no-expenses', level: null, paceRatio, usedRatio };

  // Compare integer fractions exactly at 50%, 85%, 115% and 80% boundaries.
  const spending = BigInt(expense);
  const totalBudget = BigInt(amount);
  const pacedSpending = spending * BigInt(daysInMonth);
  const elapsedBudget = totalBudget * BigInt(elapsedDays);
  const level: BudgetLevel = spending > totalBudget ? 6
    : spending * 5n >= totalBudget * 4n ? 5
    : pacedSpending * 2n <= elapsedBudget ? 1
    : pacedSpending * 100n <= elapsedBudget * 85n ? 2
    : pacedSpending * 100n <= elapsedBudget * 115n ? 3 : 4;
  return { ...common, status: 'rated', level, paceRatio, usedRatio };
}

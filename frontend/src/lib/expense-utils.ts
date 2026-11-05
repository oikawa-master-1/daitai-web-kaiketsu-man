import { isCalendarDate } from './calendar-utils.ts';

export type ExpenseRecord = { id: string; date: string; kind: 'income' | 'expense'; amount: number; category: string; note: string; createdAt: string; updatedAt: string };
export const MAX_AMOUNT = 999_999_999;

export function parseYen(value: string): number {
  // Do not turn a blank amount, fraction or exponent into a different amount.
  if (!/^\d{1,9}$/.test(value.trim())) throw new Error('金額は1〜999,999,999円の整数で入力してください。');
  const amount = Number(value.trim());
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > MAX_AMOUNT) throw new Error('金額は1〜999,999,999円の整数で入力してください。');
  return amount;
}

export function parseExpenseRecord(value: unknown): ExpenseRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('収支記録の形式が正しくありません。');
  const source = value as Record<string, unknown>;
  const string = (key: string, max: number, required: boolean) => {
    const result = source[key];
    if (typeof result !== 'string' || result.length > max || (required && !result.trim())) throw new Error(`${key}の文字数や形式を確認してください。`);
    return result;
  };
  const id = string('id', 120, true);
  const date = string('date', 10, true);
  if (!isCalendarDate(date)) throw new Error('正しい日付を入力してください。');
  if (source.kind !== 'income' && source.kind !== 'expense') throw new Error('収入か支出を選んでください。');
  if (typeof source.amount !== 'number' || !Number.isSafeInteger(source.amount) || source.amount < 1 || source.amount > MAX_AMOUNT) throw new Error('金額は1〜999,999,999円の整数で入力してください。');
  const category = string('category', 40, true).trim();
  const note = string('note', 200, false);
  const createdAt = string('createdAt', 40, true);
  const updatedAt = string('updatedAt', 40, true);
  if (![createdAt, updatedAt].every((date) => /^\d{4}-\d{2}-\d{2}T/.test(date) && Number.isFinite(Date.parse(date)))) throw new Error('保存日時が正しくありません。');
  return { id, date, kind: source.kind, amount: source.amount, category, note, createdAt, updatedAt };
}

export function monthlyExpenses(records: ExpenseRecord[], month: string): ExpenseRecord[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
  return records.filter((record) => record.date.startsWith(`${month}-`))
    .sort((a, b) => b.date.localeCompare(a.date) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.id.localeCompare(b.id));
}
export function expenseTotals(records: ExpenseRecord[]) {
  let income = 0;
  let expense = 0;
  for (const record of records) {
    parseExpenseRecord(record);
    if (record.kind === 'income') income += record.amount;
    else expense += record.amount;
    if (!Number.isSafeInteger(income) || !Number.isSafeInteger(expense)) throw new Error('合計金額が安全に扱える整数の範囲を超えています。');
  }
  return { income, expense, balance: income - expense };
}
export function categoryExpenses(records: ExpenseRecord[]): { category: string; amount: number }[] {
  const totals = new Map<string, number>();
  for (const record of records) if (record.kind === 'expense') {
    parseExpenseRecord(record);
    const next = (totals.get(record.category) ?? 0) + record.amount;
    if (!Number.isSafeInteger(next)) throw new Error('カテゴリ合計が安全に扱える範囲を超えています。');
    totals.set(record.category, next);
  }
  return Array.from(totals, ([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category, 'ja'));
}
export function formatYen(amount: number): string { return `${amount.toLocaleString('ja-JP')}円`; }

export function recentExpenseNotes(records: readonly ExpenseRecord[], category: string): string[] {
  const sorted = [...records].sort((a, b) =>
    Number(b.category === category) - Number(a.category === category) ||
    b.date.localeCompare(a.date) ||
    Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
  );
  const notes = new Set<string>();
  for (const record of sorted) {
    const note = record.note.trim();
    if (!note || /[\r\n]/.test(note)) continue;
    notes.add(note);
    if (notes.size === 12) break;
  }
  return [...notes];
}

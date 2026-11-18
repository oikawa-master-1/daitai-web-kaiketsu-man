import { parseExpenseRecord, type ExpenseRecord } from './expense-utils.ts';
import { parseStudyQuestion, parseStudyCategory, parseStudyReview, type StudyQuestion, type StudyCategoryRecord, type StudyReviewRecord } from './study-utils.ts';
import { parseMonthlyBudget, type MonthlyBudgetRecord } from './dashboard-utils.ts';
import { isCalendarStickerSelection, type CalendarStickerId } from './calendar-stickers.ts';

export type MemoRecord = {
  id: string;
  title: string;
  body: string;
  groupId: string | null;
  createdAt: string;
  updatedAt: string;
  order?: number;
};

export type GroupRecord = { id: string; name: string; color: string; order: number };

export type CalendarRecord = {
  id: string;
  title: string;
  start: string;
  end: string;
  breakMinutes: number;
  nextDay: boolean;
  note: string;
  stickers?: CalendarStickerId[];
  updatedAt: string;
};

export type StoreName = 'memos' | 'memo-groups' | 'calendar' | 'expenses' | 'study-questions' | 'study-categories' | 'study-review' | 'expense-settings';
type ToolRecord = MemoRecord | GroupRecord | CalendarRecord | ExpenseRecord | StudyQuestion | StudyCategoryRecord | StudyReviewRecord | MonthlyBudgetRecord;

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('記録の形式が正しくありません。');
  return value as Record<string, unknown>;
}
function text(value: unknown, max: number, allowEmpty = true): string {
  if (typeof value !== 'string' || value.length > max || (!allowEmpty && !value.trim())) throw new Error('文字列の形式や長さを確認してください。');
  return value;
}
function timestamp(value: unknown): string {
  const result = text(value, 40, false);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(result) || !Number.isFinite(Date.parse(result))) throw new Error('保存日時の形式が正しくありません。');
  return result;
}
export function validDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value.slice(0, 4) !== '0000' &&
    Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}
export function parseRecord(store: 'memos', value: unknown): MemoRecord;
export function parseRecord(store: 'memo-groups', value: unknown): GroupRecord;
export function parseRecord(store: 'calendar', value: unknown): CalendarRecord;
export function parseRecord(store: 'expenses', value: unknown): ExpenseRecord;
export function parseRecord(store: 'study-questions', value: unknown): StudyQuestion;
export function parseRecord(store: 'study-categories', value: unknown): StudyCategoryRecord;
export function parseRecord(store: 'study-review', value: unknown): StudyReviewRecord;
export function parseRecord(store: 'expense-settings', value: unknown): MonthlyBudgetRecord;
export function parseRecord(store: StoreName, value: unknown): ToolRecord;
export function parseRecord(store: StoreName, value: unknown): ToolRecord {
  if (store === 'expenses') return parseExpenseRecord(value);
  if (store === 'study-questions') return parseStudyQuestion(value);
  if (store === 'study-categories') return parseStudyCategory(value);
  if (store === 'study-review') return parseStudyReview(value);
  if (store === 'expense-settings') return parseMonthlyBudget(value);
  const item = object(value);
  const id = text(item.id, 120, false);
  if (store === 'memos') {
    const title = text(item.title, 120);
    const body = text(item.body, 100_000);
    if (!title.trim() && !body.trim()) throw new Error('メモのタイトルか本文を入力してください。');
    if (item.order !== undefined && (typeof item.order !== 'number' || !Number.isSafeInteger(item.order) || item.order < 0)) throw new Error('メモの並び順が正しくありません。');
    return { id, title, body, groupId: item.groupId === null ? null : text(item.groupId, 120, false), createdAt: timestamp(item.createdAt), updatedAt: timestamp(item.updatedAt), ...(item.order === undefined ? {} : { order: item.order }) };
  }
  if (store === 'memo-groups') {
    if (typeof item.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(item.color) || typeof item.order !== 'number' || !Number.isSafeInteger(item.order) || item.order < 0) throw new Error('グループの色または並び順が正しくありません。');
    return { id, name: text(item.name, 40, false), color: item.color, order: item.order };
  }
  const title = text(item.title, 120);
  const note = text(item.note, 200);
  const start = text(item.start, 5);
  const end = text(item.end, 5);
  const stickers = item.stickers;
  if (stickers !== undefined && !isCalendarStickerSelection(stickers)) throw new Error('ステッカーは異なる種類を3枚まで選んでください。');
  if (!title.trim() && !note.trim() && !start && !end && !stickers?.length) throw new Error('予定名・時間・メモ・ステッカーのいずれかを入力してください。');
  const isTime = (time: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  if (!validDate(id) || typeof item.nextDay !== 'boolean' || typeof item.breakMinutes !== 'number' || !Number.isSafeInteger(item.breakMinutes) || item.breakMinutes < 0 || item.breakMinutes > 2880) throw new Error('日付・休憩時間・翌日設定が正しくありません。');
  if ((start || end) && (!isTime(start) || !isTime(end))) throw new Error('開始・終了時間を両方正しく指定してください。');
  if (start && end) {
    const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
    const duration = minutes(end) - minutes(start) + (item.nextDay ? 1440 : 0);
    if (duration < 0 || item.breakMinutes > duration) throw new Error('終了・休憩時間が作業時間に収まりません。');
  } else if (item.breakMinutes || item.nextDay) throw new Error('時間を指定しない場合は休憩0分・翌日終了なしにしてください。');
  return { id, title, start, end, breakMinutes: item.breakMinutes, nextDay: item.nextDay, note, updatedAt: timestamp(item.updatedAt), ...(stickers === undefined ? {} : { stickers: [...stickers] }) };
}

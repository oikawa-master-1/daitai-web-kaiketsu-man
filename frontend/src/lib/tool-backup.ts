import { parseRecord, type CalendarRecord, type GroupRecord, type MemoRecord } from './tool-models.ts';
import type { ExpenseRecord } from './expense-utils.ts';
import { normalizeStudyCategory, type StudyQuestion, type StudyCategoryRecord, type StudyReviewRecord } from './study-utils.ts';
import type { MonthlyBudgetRecord } from './dashboard-utils.ts';

export type MemoBackup = { app: 'daitai-web-kaiketsu-man'; version: 1; kind: 'memo'; exportedAt: string; data: { memos: MemoRecord[]; groups: GroupRecord[] } };
export type CalendarBackup = { app: 'daitai-web-kaiketsu-man'; version: 1; kind: 'calendar'; exportedAt: string; data: { entries: CalendarRecord[] } };
// Missing budget is an older backup: preserve the current setting on import.
// Explicit null clears it; a record replaces it. New exports always include it.
export type ExpenseBackup = { app: 'daitai-web-kaiketsu-man'; version: 1; kind: 'expense'; exportedAt: string; data: { entries: ExpenseRecord[]; budget?: MonthlyBudgetRecord | null } };
export type StudyBackup = { app: 'daitai-web-kaiketsu-man'; version: 1; kind: 'study'; exportedAt: string; data: { questions: StudyQuestion[]; categories?: StudyCategoryRecord[]; review?: StudyReviewRecord[] } };
export type ToolBackupData = MemoBackup | CalendarBackup | ExpenseBackup | StudyBackup;
export type BackupKind = ToolBackupData['kind'];

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('バックアップの形式が正しくありません。');
  return value as Record<string, unknown>;
}
function items<T extends { id: string }>(value: unknown, parse: (item: unknown) => T): T[] {
  if (!Array.isArray(value) || value.length > 5000) throw new Error('記録の配列がないか、5,000件を超えています。');
  const result = value.map(parse);
  if (new Set(result.map((item) => item.id)).size !== result.length) throw new Error('同じIDの記録が重複しています。');
  return result;
}
export function parseBackup(value: unknown, kind: BackupKind): ToolBackupData {
  const source = record(value);
  if (source.app !== 'daitai-web-kaiketsu-man' || source.version !== 1 || source.kind !== kind) throw new Error('このツールのバージョン1のバックアップJSONを選んでください。');
  if (typeof source.exportedAt !== 'string' || !Number.isFinite(Date.parse(source.exportedAt))) throw new Error('書き出し日時が正しくありません。');
  const data = record(source.data);
  if (kind === 'memo') {
    const memos = items(data.memos, (item) => parseRecord('memos', item));
    const groups = items(data.groups, (item) => parseRecord('memo-groups', item));
    const names = groups.map((group) => group.name.trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase('ja'));
    if (new Set(names).size !== names.length) throw new Error('同じ名前のグループが重複しています。');
    return { app: source.app, version: 1, kind, exportedAt: source.exportedAt, data: { memos, groups } };
  }
  if (kind === 'calendar') return { app: source.app, version: 1, kind, exportedAt: source.exportedAt, data: { entries: items(data.entries, (item) => parseRecord('calendar', item)) } };
  if (kind === 'expense') {
    const entries = items(data.entries, (item) => parseRecord('expenses', item));
    const budget = Object.hasOwn(data, 'budget') ? { budget: data.budget === null ? null : parseRecord('expense-settings', data.budget) } : {};
    return { app: source.app, version: 1, kind, exportedAt: source.exportedAt, data: { entries, ...budget } };
  }
  const questions = items(data.questions, (item) => parseRecord('study-questions', item));
  const categories = Object.hasOwn(data, 'categories') ? items(data.categories, (item) => parseRecord('study-categories', item)) : undefined;
  const review = Object.hasOwn(data, 'review') ? items(data.review, (item) => parseRecord('study-review', item)) : undefined;
  if (categories && new Set(categories.map(category => normalizeStudyCategory(category.name))).size !== categories.length) throw new Error('同じ名前のカテゴリが重複しています。');
  return { app: source.app, version: 1, kind, exportedAt: source.exportedAt, data: { questions, ...(categories ? { categories } : {}), ...(review ? { review } : {}) } };
}

export function backupCount(backup: ToolBackupData): number {
  if (backup.kind === 'memo') return backup.data.memos.length;
  if (backup.kind === 'study') return backup.data.questions.length;
  return backup.data.entries.length;
}

export function mergeMemoBackup(backup: MemoBackup, existing: GroupRecord[]) {
  const normalize = (name: string) => name.trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase('ja');
  const byId = new Map(existing.map((group) => [group.id, group]));
  for (const group of backup.data.groups) {
    const current = byId.get(group.id);
    if (current && normalize(current.name) !== normalize(group.name)) throw new Error('同じIDに異なる名前のグループがあります。既存グループを確認してください。データは変更していません。');
  }
  const byName = new Map(existing.map((group) => [normalize(group.name), group.id]));
  const remap = new Map<string, string>();
  const groups: GroupRecord[] = [];
  for (const group of backup.data.groups) {
    const match = byName.get(normalize(group.name));
    if (match && match !== group.id) remap.set(group.id, match);
    else groups.push(group);
  }
  return { groups, memos: backup.data.memos.map((memo) => ({ ...memo, groupId: memo.groupId ? remap.get(memo.groupId) ?? memo.groupId : null })) };
}

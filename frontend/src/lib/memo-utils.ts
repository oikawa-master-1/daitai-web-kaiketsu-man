import type { GroupRecord, MemoRecord } from './tool-models.ts';

type MemoDraft = Pick<MemoRecord, 'title' | 'body'>;

export function getMemoDraftError(draft: MemoDraft): string | null {
  if (!draft.title.trim() && !draft.body.trim()) return 'タイトルか本文を入力してください。';
  if (draft.title.length > 120 || draft.body.length > 100_000) return '入力文字数の上限を確認してください。';
  return null;
}

export function canAutosaveMemo({ draft, dirty, busy, unavailable, conflict }: {
  draft: MemoDraft | null;
  dirty: boolean;
  busy: boolean;
  unavailable: boolean;
  conflict: boolean;
}): boolean {
  return draft !== null && dirty && !busy && !unavailable && !conflict && getMemoDraftError(draft) === null;
}

export function validateMemoGroupName(name: string, groups: readonly GroupRecord[], exceptId?: string): string {
  const clean = name.trim();
  if (!clean || clean.length > 40) throw new Error('グループ名を1〜40文字で入力してください。');
  const normalized = (value: string) => value.trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase('ja');
  if (groups.some(group => group.id !== exceptId && normalized(group.name) === normalized(clean))) throw new Error('同じ名前のグループがあります。別の名前を入力してください。');
  return clean;
}

// Legacy backups have no order. Creation time keeps them stable when selected or
// edited; updatedAt is deliberately unrelated to the list position.
export function effectiveMemoOrder(record: MemoRecord): number {
  if (record.order !== undefined) {
    if (!Number.isSafeInteger(record.order) || record.order < 0) throw new Error('メモの並び順が正しくありません。');
    return record.order;
  }
  const created = Date.parse(record.createdAt);
  if (!Number.isSafeInteger(created)) throw new Error('メモの作成日時が正しくありません。');
  return created;
}

// Callers pass one displayed group bucket, including any orphaned records shown
// under the ungrouped heading. Never sort or renumber another bucket here.
export function sortMemos(bucket: readonly MemoRecord[]): MemoRecord[] {
  if (new Set(bucket.map(record => record.id)).size !== bucket.length) throw new Error('同じIDのメモが重複しています。');
  const keyed = bucket.map(record => ({ record, order: effectiveMemoOrder(record) }));
  return keyed.sort((a, b) => a.order - b.order || a.record.id.localeCompare(b.record.id)).map(item => item.record);
}

export function getNextMemoOrder(bucket: readonly MemoRecord[]): number {
  let maximum = -1;
  for (const record of bucket) maximum = Math.max(maximum, effectiveMemoOrder(record));
  const next = maximum + 1;
  if (!Number.isSafeInteger(next)) throw new Error('メモの並び順が上限に達しています。並び替えてから再試行してください。');
  return next;
}

export function moveMemo(bucket: readonly MemoRecord[], id: string, direction: -1 | 1): MemoRecord[] {
  if (direction !== -1 && direction !== 1) throw new Error('メモを移動する方向が正しくありません。');
  const sorted = sortMemos(bucket);
  const index = sorted.findIndex(record => record.id === id);
  if (index < 0) throw new Error('移動するメモが見つかりません。');
  const target = index + direction;
  if (target < 0 || target >= sorted.length) return sorted;
  [sorted[index], sorted[target]] = [sorted[target], sorted[index]];
  return sorted.map((record, order) => ({ ...record, order }));
}

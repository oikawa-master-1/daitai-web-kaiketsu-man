/** Markdown source stays separate from the memo tool's records and settings. */
export const MAX_MARKDOWN_BODY_BYTES = 1_000_000;
export const MAX_MARKDOWN_SNAPSHOT_BYTES = 20_000_000;
export const MAX_MARKDOWN_DOCUMENTS = 1000;
export const MAX_MARKDOWN_GROUPS = 200;
export type MarkdownDocument = {
  id: string; title: string; body: string; groupId: string | null;
  createdAt: string; updatedAt: string; order: number;
};
export type MarkdownGroup = { id: string; name: string; color: string; order: number };
export type MarkdownSnapshot = { schemaVersion: 1; revision: number; groups: MarkdownGroup[]; documents: MarkdownDocument[] };
export type MarkdownBackup = { app: 'daitai-web-kaiketsu-man'; kind: 'markdown-editor'; version: 1; exportedAt: string; data: MarkdownSnapshot };
export type MarkdownImportFile = { name: string; body: string };

export function emptyMarkdownSnapshot(): MarkdownSnapshot {
  return { schemaVersion: 1, revision: 0, groups: [], documents: [] };
}
const byteLength = (value: string) => new TextEncoder().encode(value).byteLength;
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Markdownデータの形式が正しくありません。');
  return value as Record<string, unknown>;
}
function string(value: unknown, name: string, max = 120): string {
  if (typeof value !== 'string' || value.length > max) throw new Error(`${name}は${max}文字以内にしてください。`);
  return value;
}
function identifier(value: unknown): string {
  const result = string(value, 'ID', 200);
  if (!result || /[\u0000-\u001f]/.test(result)) throw new Error('IDが正しくありません。');
  return result;
}
function integer(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new Error(`${name}が正しくありません。`);
  return value;
}
function timestamp(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 19) !== value.slice(0, 19)) throw new Error('日時が正しくありません。');
  return value;
}
const normalizedName = (value: string) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ja');
export function validateMarkdownGroupName(name: string, groups: readonly MarkdownGroup[], exceptId?: string): string {
  const result = string(name, 'グループ名', 40).trim();
  if (!result) throw new Error('グループ名を1〜40文字で入力してください。');
  if (groups.some(group => group.id !== exceptId && normalizedName(group.name) === normalizedName(result))) throw new Error('同じ名前のグループがあります。');
  return result;
}
function parseGroup(value: unknown): MarkdownGroup {
  const source = record(value);
  const color = string(source.color, '色', 7);
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error('グループの色が正しくありません。');
  return { id: identifier(source.id), name: validateMarkdownGroupName(source.name as string, []), color, order: integer(source.order, 'グループの並び順') };
}
export function parseMarkdownDocument(value: unknown): MarkdownDocument {
  const source = record(value);
  if (typeof source.body !== 'string' || byteLength(source.body) > MAX_MARKDOWN_BODY_BYTES) throw new Error('Markdown本文は1文書につき1MB以内にしてください。');
  const createdAt = timestamp(source.createdAt); const updatedAt = timestamp(source.updatedAt);
  if (Date.parse(updatedAt) < Date.parse(createdAt)) throw new Error('更新日時が作成日時より前になっています。');
  return { id: identifier(source.id), title: string(source.title, '文書タイトル'), body: source.body, groupId: source.groupId === null ? null : identifier(source.groupId), createdAt, updatedAt, order: integer(source.order, '文書の並び順') };
}
function array<T extends { id: string }>(value: unknown, parse: (value: unknown) => T, max: number): T[] {
  if (!Array.isArray(value) || value.length > max) throw new Error(`登録件数は${max}件以内にしてください。`);
  const result = value.map(parse);
  if (new Set(result.map(item => item.id)).size !== result.length) throw new Error('同じIDのデータが重複しています。');
  return result;
}
export function parseMarkdownSnapshot(value: unknown): MarkdownSnapshot {
  if (byteLength(JSON.stringify(value) ?? '') > MAX_MARKDOWN_SNAPSHOT_BYTES) throw new Error('Markdownデータ全体は20MB以内にしてください。');
  const source = record(value);
  if (source.schemaVersion !== 1) throw new Error('対応していないMarkdownデータのバージョンです。');
  const groups = array(source.groups, parseGroup, MAX_MARKDOWN_GROUPS);
  for (const group of groups) validateMarkdownGroupName(group.name, groups, group.id);
  const documents = array(source.documents, parseMarkdownDocument, MAX_MARKDOWN_DOCUMENTS);
  const groupIds = new Set(groups.map(group => group.id));
  if (documents.some(document => document.groupId !== null && !groupIds.has(document.groupId))) throw new Error('文書の所属グループが見つかりません。');
  return { schemaVersion: 1, revision: integer(source.revision, 'データの更新番号'), groups, documents };
}
export function createMarkdownBackup(snapshot: MarkdownSnapshot, now = new Date().toISOString()): MarkdownBackup {
  return { app: 'daitai-web-kaiketsu-man', kind: 'markdown-editor', version: 1, exportedAt: timestamp(now), data: { ...parseMarkdownSnapshot(snapshot), revision: 0 } };
}
export function parseMarkdownBackup(value: unknown): MarkdownBackup {
  const source = record(value);
  if (source.app !== 'daitai-web-kaiketsu-man' || source.kind !== 'markdown-editor' || source.version !== 1) throw new Error('マークダウンエディタのバージョン1のJSONを選択してください。');
  return createMarkdownBackup(parseMarkdownSnapshot(source.data), timestamp(source.exportedAt));
}
export function mergeMarkdownSnapshots(existing: MarkdownSnapshot, incoming: MarkdownSnapshot): MarkdownSnapshot {
  const current = parseMarkdownSnapshot(existing); const added = parseMarkdownSnapshot(incoming);
  const merge = <T extends { id: string }>(old: T[], next: T[]) => [...new Map([...old, ...next].map(item => [item.id, item])).values()];
  return parseMarkdownSnapshot({ ...current, groups: merge(current.groups, added.groups), documents: merge(current.documents, added.documents) });
}
export function removeMarkdownGroup(value: MarkdownSnapshot, id: string): MarkdownSnapshot {
  const snapshot = parseMarkdownSnapshot(value);
  const moved = snapshot.documents.filter(document => document.groupId === id).sort(byOrder);
  let order = nextMarkdownOrder(snapshot.documents.filter(document => document.groupId === null));
  const orders = new Map(moved.map(document => [document.id, order++]));
  return parseMarkdownSnapshot({ ...snapshot, groups: snapshot.groups.filter(group => group.id !== id), documents: snapshot.documents.map(document => document.groupId === id ? { ...document, groupId: null, order: orders.get(document.id)! } : document) });
}
function byOrder(a: { order: number; id: string }, b: { order: number; id: string }): number { return a.order - b.order || a.id.localeCompare(b.id); }
export function nextMarkdownOrder(records: readonly { order: number }[]): number {
  const result = records.reduce((maximum, item) => Math.max(maximum, item.order), -1) + 1;
  if (!Number.isSafeInteger(result)) throw new Error('並び順が上限に達しました。並び替えてから再試行してください。');
  return result;
}
function move<T extends { id: string; order: number }>(records: readonly T[], id: string, direction: -1 | 1): T[] {
  if (direction !== -1 && direction !== 1) throw new Error('並び替えの方向が正しくありません。');
  const sorted = [...records].sort(byOrder);
  const index = sorted.findIndex(item => item.id === id);
  if (index < 0) throw new Error('並び替える項目が見つかりません。');
  const target = index + direction;
  if (target < 0 || target >= sorted.length) return sorted;
  [sorted[index], sorted[target]] = [sorted[target], sorted[index]];
  return sorted.map((item, order) => ({ ...item, order }));
}
export function moveMarkdownGroup(value: MarkdownSnapshot, id: string, direction: -1 | 1): MarkdownSnapshot {
  const snapshot = parseMarkdownSnapshot(value);
  return { ...snapshot, groups: move(snapshot.groups, id, direction) };
}
export function moveMarkdownDocument(value: MarkdownSnapshot, id: string, direction: -1 | 1): MarkdownSnapshot {
  const snapshot = parseMarkdownSnapshot(value);
  const selected = snapshot.documents.find(document => document.id === id);
  if (!selected) throw new Error('文書が見つかりません。');
  const reordered = new Map(move(snapshot.documents.filter(document => document.groupId === selected.groupId), id, direction).map(document => [document.id, document]));
  return { ...snapshot, documents: snapshot.documents.map(document => reordered.get(document.id) ?? document) };
}
export function searchMarkdownDocuments(snapshot: MarkdownSnapshot, query: string): MarkdownDocument[] {
  const needle = query.normalize('NFKC').trim().toLocaleLowerCase('ja');
  return snapshot.documents.filter(document => !needle || `${document.title}\n${document.body}`.normalize('NFKC').toLocaleLowerCase('ja').includes(needle)).sort(byOrder);
}
export function markdownFilename(title: string): string {
  const clean = title.trim().replace(/\.markdown$|\.md$/i, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/g, '').slice(0, 100);
  return `${clean || '無題の文書'}.md`;
}
export function importMarkdownFiles(value: MarkdownSnapshot, files: readonly MarkdownImportFile[], groupId: string | null, now = new Date().toISOString(), makeId: () => string = () => crypto.randomUUID()): MarkdownSnapshot {
  const snapshot = parseMarkdownSnapshot(value);
  if (groupId !== null && !snapshot.groups.some(group => group.id === groupId)) throw new Error('インポート先のグループが見つかりません。');
  let order = nextMarkdownOrder(snapshot.documents.filter(document => document.groupId === groupId));
  const documents = files.map(file => {
    if (!/\.(md|markdown)$/i.test(file.name)) throw new Error('.md または .markdown ファイルを選択してください。');
    return { id: makeId(), title: file.name.replace(/\.(md|markdown)$/i, '').slice(0, 120), body: file.body, groupId, createdAt: now, updatedAt: now, order: order++ };
  });
  return parseMarkdownSnapshot({ ...snapshot, documents: [...snapshot.documents, ...documents] });
}

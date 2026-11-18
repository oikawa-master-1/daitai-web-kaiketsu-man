import { parseRecord, type StoreName } from './tool-models';
import { getStudyCategories, parseStudyQuestion, validateStudyCategoryName, UNCATEGORIZED_STUDY, type StudyQuestion, type StudyCategoryRecord, type StudyReviewRecord } from './study-utils';

export type { StoreName } from './tool-models';
export const STORAGE_EVENT = 'web-kaiketsu:records-updated';
export const STORAGE_CHANNEL = 'web-kaiketsu-records';
const STORES: StoreName[] = ['memos', 'memo-groups', 'calendar', 'expenses', 'study-questions', 'expense-settings', 'study-categories', 'study-review'];
const DATABASE = 'web-kaiketsu-data';

export function storageMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') return 'ブラウザの保存容量が不足しています。内容を手元に控え、不要なデータや空き容量を確認してください。';
  return `このブラウザへの保存・読み込みに失敗しました。ブラウザの保存設定を確認し、再試行してください。${error instanceof Error ? `（${error.message}）` : ''}`;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDBを利用できません。')); return; }
    let settled = false;
    const request = indexedDB.open(DATABASE, 4);
    request.onupgradeneeded = () => {
      for (const store of STORES) if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store, { keyPath: 'id' });
    };
    request.onerror = () => { settled = true; reject(request.error ?? new Error('保存領域を開けませんでした。')); };
    request.onblocked = () => { settled = true; reject(new Error('別のタブを閉じてから再試行してください。')); };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      if (settled) database.close();
      else resolve(database);
    };
  });
}

function notify(stores: StoreName[]) {
  window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: stores }));
  try {
    const channel = new BroadcastChannel(STORAGE_CHANNEL);
    channel.postMessage(stores);
    channel.close();
  } catch { /* 保存自体は通知APIの有無に依存しません。 */ }
}

export async function readRecords<T extends { id: string }>(store: StoreName): Promise<T[]> {
  const database = await openDatabase();
  try {
    return await new Promise<T[]>((resolve, reject) => {
      const transaction = database.transaction(store, 'readonly');
      const request = transaction.objectStore(store).getAll();
      transaction.oncomplete = () => {
        try { resolve(request.result.map((value: unknown) => parseRecord(store, value) as unknown as T)); }
        catch (error) { reject(error); }
      };
      transaction.onabort = () => reject(transaction.error ?? new Error('読み込みを完了できませんでした。'));
      transaction.onerror = () => reject(transaction.error ?? request.error);
    });
  } finally { database.close(); }
}

// A backup can update both memo stores in a single transaction.
export async function writeStores(updates: Partial<Record<StoreName, { records?: { id: string }[]; deleteIds?: string[]; replace?: boolean }>>): Promise<void> {
  const stores = Object.keys(updates) as StoreName[];
  if (!stores.length) return;
  const normalized = stores.map((store) => ({ store, update: updates[store]!, records: (updates[store]!.records ?? []).map((record) => parseRecord(store, record)) }));
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(stores, 'readwrite');
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('保存できませんでした。'));
      transaction.onabort = () => reject(transaction.error ?? new Error('保存を完了できませんでした。'));
      try {
        for (const { store, update, records } of normalized) {
          const target = transaction.objectStore(store);
          if (update.replace) target.clear();
          for (const id of update.deleteIds ?? []) target.delete(id);
          for (const record of records) target.put(record);
        }
      } catch (error) { transaction.abort(); reject(error); }
    });
  } finally { database.close(); }
  notify(stores);
}

export function putRecords<T extends { id: string }>(store: StoreName, records: T[]) { return writeStores({ [store]: { records } }); }
export function deleteRecords(store: StoreName, ids: string[]) { return writeStores({ [store]: { deleteIds: ids } }); }
export function replaceRecords<T extends { id: string }>(store: StoreName, records: T[]) { return writeStores({ [store]: { records, replace: true } }); }

// Read each memo within the write transaction so reordering never restores a
// stale title/body from another tab's earlier list snapshot.
export async function reorderMemoRecords(updates: { id: string; order: number }[]): Promise<void> {
  if (!updates.length) return;
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('memos', 'readwrite');
      const store = transaction.objectStore('memos');
      let failure: unknown;
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('並び替えを完了できませんでした。'));
      transaction.onerror = () => reject(failure ?? transaction.error ?? new Error('並び順を保存できませんでした。'));
      for (const update of updates) {
        const request = store.get(update.id);
        request.onsuccess = () => {
          if (failure) return;
          try {
            if (!request.result) throw new Error('メモが削除されています。一覧を読み直してから並び替えてください。');
            const record = parseRecord('memos', { ...request.result, order: update.order });
            store.put(record);
          } catch (cause) { failure = cause; transaction.abort(); }
        };
      }
    });
  } finally { database.close(); }
  notify(['memos']);
}

// Read and update related study records in one transaction, including changes
// made in another tab since the editor opened.
async function mutateStudy(operation: (context: {
  questions: StudyQuestion[];
  categories: StudyCategoryRecord[];
  reviews: StudyReviewRecord[];
  transaction: IDBTransaction;
}) => void): Promise<void> {
  const stores: StoreName[] = ['study-questions', 'study-categories', 'study-review'];
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(stores, 'readwrite');
      const questionRequest = transaction.objectStore('study-questions').getAll();
      const categoryRequest = transaction.objectStore('study-categories').getAll();
      const reviewRequest = transaction.objectStore('study-review').getAll();
      let remaining = 3;
      let failure: unknown;
      const loaded = () => {
        if (--remaining) return;
        try {
          operation({
            questions: questionRequest.result.map(value => parseRecord('study-questions', value)),
            categories: categoryRequest.result.map(value => parseRecord('study-categories', value)),
            reviews: reviewRequest.result.map(value => parseRecord('study-review', value)),
            transaction,
          });
        } catch (cause) { failure = cause; transaction.abort(); }
      };
      questionRequest.onsuccess = loaded;
      categoryRequest.onsuccess = loaded;
      reviewRequest.onsuccess = loaded;
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(failure ?? transaction.error ?? new Error('学習データを保存できませんでした。'));
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('学習データを保存できませんでした。'));
    });
  } finally { database.close(); }
  notify(stores);
}

export async function addStudyCategory(value: string): Promise<void> {
  await mutateStudy(({ questions, categories, transaction }) => {
    const name = validateStudyCategoryName(value, getStudyCategories(questions, categories));
    const id = globalThis.crypto?.randomUUID?.() ?? `study-category-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    transaction.objectStore('study-categories').put({ id, name });
  });
}

export async function renameStudyCategory(original: string, value: string): Promise<void> {
  await mutateStudy(({ questions, categories, transaction }) => {
    const names = getStudyCategories(questions, categories);
    if (!names.includes(original)) throw new Error('カテゴリが変更されています。一覧を再読み込みしてください。');
    const name = validateStudyCategoryName(value, names, original);
    const now = new Date().toISOString();
    for (const question of questions) if (question.category === original) {
      transaction.objectStore('study-questions').put({ ...question, category: name, updatedAt: now });
    }
    const matches = categories.filter(category => category.name === original);
    const categoryStore = transaction.objectStore('study-categories');
    if (matches.length) for (const category of matches) categoryStore.put({ ...category, name });
    else categoryStore.put({ id: globalThis.crypto?.randomUUID?.() ?? `category-${Date.now()}`, name });
  });
}

export async function deleteStudyCategory(name: string): Promise<void> {
  if (name === UNCATEGORIZED_STUDY) throw new Error('未分類カテゴリは削除できません。');
  await mutateStudy(({ questions, categories, transaction }) => {
    const now = new Date().toISOString();
    for (const question of questions) if (question.category === name) {
      transaction.objectStore('study-questions').put({ ...question, category: UNCATEGORIZED_STUDY, updatedAt: now });
    }
    for (const category of categories) if (category.name === name) transaction.objectStore('study-categories').delete(category.id);
  });
}

export async function saveStudyQuestions(records: readonly StudyQuestion[], expected: readonly StudyQuestion[] = []): Promise<void> {
  const normalized = records.map(parseStudyQuestion);
  if (new Set(normalized.map(question => question.id)).size !== normalized.length) throw new Error('問題のIDが重複しています。');
  const originals = new Map(expected.map(question => [question.id, question]));
  await mutateStudy(({ questions, categories, transaction }) => {
    const available = getStudyCategories(questions, categories);
    const existing = new Map(questions.map(question => [question.id, question]));
    for (const question of normalized) {
      if (!available.includes(question.category)) throw new Error('登録先のカテゴリが見つかりません。カテゴリを作成してください。');
      const original = originals.get(question.id);
      const current = existing.get(question.id);
      if (original ? JSON.stringify(current) !== JSON.stringify(original) : current !== undefined) {
        throw new Error('問題がほかの画面で変更または削除されています。入力を控え、一覧を再読み込みしてください。');
      }
    }
    const store = transaction.objectStore('study-questions');
    for (const question of normalized) store.put(question);
  });
}

export async function deleteStudyQuestion(id: string): Promise<void> {
  await mutateStudy(({ transaction }) => {
    transaction.objectStore('study-questions').delete(id);
    transaction.objectStore('study-review').delete(id);
  });
}

export async function recordStudyResult(id: string, correct: boolean, reviewMode: boolean): Promise<void> {
  await mutateStudy(({ questions, transaction }) => {
    if (!questions.some(question => question.id === id)) return;
    const store = transaction.objectStore('study-review');
    if (!correct) store.put({ id, updatedAt: new Date().toISOString() });
    else if (reviewMode) store.delete(id);
  });
}

import { parseRecord, type StoreName } from './tool-models';

export type { StoreName } from './tool-models';
export const STORAGE_EVENT = 'web-kaiketsu:records-updated';
export const STORAGE_CHANNEL = 'web-kaiketsu-records';
const STORES: StoreName[] = ['memos', 'memo-groups', 'calendar', 'expenses', 'study-questions', 'expense-settings'];
const DATABASE = 'web-kaiketsu-data';

export function storageMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') return 'ブラウザの保存容量が不足しています。内容を手元に控え、不要なデータや空き容量を確認してください。';
  return `このブラウザへの保存・読み込みに失敗しました。ブラウザの保存設定を確認し、再試行してください。${error instanceof Error ? `（${error.message}）` : ''}`;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDBを利用できません。')); return; }
    let settled = false;
    const request = indexedDB.open(DATABASE, 3);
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

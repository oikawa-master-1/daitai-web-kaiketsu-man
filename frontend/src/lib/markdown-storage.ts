import { emptyMarkdownSnapshot, parseMarkdownSnapshot, type MarkdownSnapshot } from './markdown-documents';

export const MARKDOWN_DATABASE = 'web-kaiketsu-markdown-v1';
export const MARKDOWN_STORAGE_EVENT = 'web-kaiketsu:markdown-updated';
export const MARKDOWN_STORAGE_CHANNEL = 'web-kaiketsu-markdown-updates';
const STORE = 'snapshots';
const SNAPSHOT_KEY = 'current';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDBを利用できません。ブラウザの保存設定を確認してください。')); return; }
    let finished = false;
    const request = indexedDB.open(MARKDOWN_DATABASE, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE); };
    request.onerror = () => { finished = true; reject(request.error ?? new Error('Markdownの保存領域を開けませんでした。')); };
    request.onblocked = () => { finished = true; reject(new Error('別のMarkdownエディタのタブを閉じて再試行してください。')); };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      if (finished) database.close(); else resolve(database);
    };
  });
}
export async function loadMarkdownSnapshot(): Promise<MarkdownSnapshot> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readonly');
      const request = transaction.objectStore(STORE).get(SNAPSHOT_KEY);
      transaction.oncomplete = () => {
        try { resolve(request.result === undefined ? emptyMarkdownSnapshot() : parseMarkdownSnapshot(request.result)); }
        catch (error) { reject(error); }
      };
      transaction.onabort = () => reject(transaction.error ?? new Error('Markdownの読み込みを完了できませんでした。'));
      transaction.onerror = () => reject(transaction.error ?? request.error ?? new Error('Markdownを読み込めませんでした。'));
    });
  } finally { database.close(); }
}
/** Read the persisted revision and write the whole validated snapshot in one transaction. */
export async function saveMarkdownSnapshot(value: MarkdownSnapshot, expectedRevision: number): Promise<MarkdownSnapshot> {
  const snapshot = parseMarkdownSnapshot(value);
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || expectedRevision !== snapshot.revision || !Number.isSafeInteger(expectedRevision + 1)) throw new Error('Markdownデータの更新番号が正しくありません。');
  const database = await openDatabase();
  let saved: MarkdownSnapshot;
  try {
    saved = await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      const request = store.get(SNAPSHOT_KEY);
      let failure: unknown;
      let next: MarkdownSnapshot;
      transaction.oncomplete = () => resolve(next);
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Markdownの保存を完了できませんでした。'));
      transaction.onerror = () => reject(failure ?? transaction.error ?? new Error('Markdownを保存できませんでした。'));
      request.onsuccess = () => {
        try {
          const current = request.result === undefined ? emptyMarkdownSnapshot() : parseMarkdownSnapshot(request.result);
          if (current.revision !== expectedRevision) throw new Error('別のタブでMarkdownデータが更新されています。入力内容を.mdで控え、再読み込みしてから確認してください。');
          next = { ...snapshot, revision: current.revision + 1 };
          store.put(next, SNAPSHOT_KEY);
        } catch (error) { failure = error; transaction.abort(); }
      };
    });
  } finally { database.close(); }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(MARKDOWN_STORAGE_EVENT, { detail: saved.revision }));
  try { const channel = new BroadcastChannel(MARKDOWN_STORAGE_CHANNEL); channel.postMessage(saved.revision); channel.close(); } catch { /* Notifications never determine save success. */ }
  return saved;
}

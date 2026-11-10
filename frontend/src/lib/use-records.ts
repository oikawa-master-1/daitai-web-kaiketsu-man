'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { deleteRecords, putRecords, readRecords, replaceRecords, storageMessage, STORAGE_CHANNEL, STORAGE_EVENT, type StoreName } from './browser-storage';

export function useRecords<T extends { id: string }>(store: StoreName) {
  const [records, setRecords] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(false);
  const busy = useRef(false);
  const refreshAfterWrite = useRef(false);
  const sequence = useRef(0);
  const reload = useCallback(async () => {
    if (busy.current) { refreshAfterWrite.current = true; return; }
    const request = ++sequence.current;
    try {
      const next = await readRecords<T>(store);
      if (alive.current && request === sequence.current) { setRecords(next); setError(null); }
    } catch (cause) {
      if (alive.current && request === sequence.current) setError(storageMessage(cause));
    } finally { if (alive.current && request === sequence.current) setLoading(false); }
  }, [store]);

  useEffect(() => {
    alive.current = true;
    void reload();
    const onUpdate = (event: Event) => { if ((event as CustomEvent<StoreName[]>).detail?.includes(store)) void reload(); };
    window.addEventListener(STORAGE_EVENT, onUpdate);
    const onFocus = () => { void reload(); };
    window.addEventListener('focus', onFocus);
    let channel: BroadcastChannel | undefined;
    try {
      channel = new BroadcastChannel(STORAGE_CHANNEL);
      channel.onmessage = (event: MessageEvent<unknown>) => { if (Array.isArray(event.data) && event.data.includes(store)) void reload(); };
    } catch { /* タブに戻った際の再読み込みでも反映します。 */ }
    return () => { alive.current = false; sequence.current++; window.removeEventListener(STORAGE_EVENT, onUpdate); window.removeEventListener('focus', onFocus); channel?.close(); };
  }, [reload, store]);

  const mutate = useCallback(async (operation: () => Promise<void>) => {
    if (busy.current) return false;
    busy.current = true;
    sequence.current++;
    setSaving(true);
    try {
      await operation();
      // Background refreshes wait until this post-commit snapshot is published.
      const next = await readRecords<T>(store);
      if (alive.current) {
        sequence.current++;
        setRecords(next); setError(null); setLoading(false);
      }
      return true;
    } catch (cause) { if (alive.current) setError(storageMessage(cause)); return false; }
    finally {
      busy.current = false;
      if (alive.current) {
        setSaving(false);
        if (refreshAfterWrite.current) { refreshAfterWrite.current = false; void reload(); }
      }
    }
  }, [store, reload]);

  const save = useCallback((record: T) => mutate(() => putRecords(store, [record])), [mutate, store]);
  const saveMany = useCallback((next: T[]) => mutate(() => putRecords(store, next)), [mutate, store]);
  const remove = useCallback((id: string) => mutate(() => deleteRecords(store, [id])), [mutate, store]);
  const replace = useCallback((next: T[]) => mutate(() => replaceRecords(store, next)), [mutate, store]);
  return { records, loading, saving, error, save, saveMany, remove, replace, reload };
}

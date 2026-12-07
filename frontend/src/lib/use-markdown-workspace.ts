'use client';

import { useEffect, useRef, useState } from 'react';
import { useUnsavedChanges } from './use-unsaved-changes';
import { emptyMarkdownSnapshot, type MarkdownDocument, type MarkdownSnapshot } from './markdown-documents';
import { MARKDOWN_STORAGE_CHANNEL, loadMarkdownSnapshot, saveMarkdownSnapshot } from './markdown-storage';

const fingerprint = (doc: MarkdownDocument | null) => doc ? JSON.stringify([doc.title, doc.body, doc.groupId]) : '';
import { MARKDOWN_VIEW_KEY, parseMarkdownView, type MarkdownView } from './markdown-view';

export function useMarkdownWorkspace() {
  const [snapshot, setSnapshot] = useState(emptyMarkdownSnapshot);
  const snapshotRef = useRef(snapshot);
  const [draft, setDraft] = useState<MarkdownDocument | null>(null);
  const draftRef = useRef<MarkdownDocument | null>(null);
  const [clean, setClean] = useState('');
  const cleanRef = useRef('');
  const [view, setView] = useState<MarkdownView>(() => parseMarkdownView(null));
  const [ready, setReady] = useState(false);
  const [composing, setComposing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{ sequence: number; text: string } | null>(null);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [viewError, setViewError] = useState('');
  const pending = useRef<Promise<boolean> | null>(null);
  const dirty = fingerprint(draft) !== clean;
  function install(next: MarkdownSnapshot) { snapshotRef.current = next; setSnapshot(next); }
  function open(doc: MarkdownDocument | null) { draftRef.current = doc; setDraft(doc); cleanRef.current = fingerprint(doc); setClean(cleanRef.current); setView(current => ({ ...current, selectedId: doc?.id ?? null })); }
  useEffect(() => {
    let active = true;
    let preferences = parseMarkdownView(null);
    try { preferences = parseMarkdownView(localStorage.getItem(MARKDOWN_VIEW_KEY)); }
    catch { setViewError('表示設定を読み込めませんでした。文書はIndexedDBから読み込みます。'); }
    void loadMarkdownSnapshot().then(data => {
      if (!active) return;
      install(data); setView(preferences); const doc = data.documents.find(item => item.id === preferences.selectedId) ?? data.documents[0] ?? null;
      open(doc); setReady(true);
    }).catch(cause => { if (active) setError(message(cause)); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(MARKDOWN_VIEW_KEY, JSON.stringify(view)); setViewError(''); }
    catch { setViewError('表示設定を保存できませんでした。文書の保存先は別のIndexedDBです。'); }
  }, [view, ready]);
  async function write(next: MarkdownSnapshot) {
    const saved = await saveMarkdownSnapshot(next, snapshotRef.current.revision);
    install(saved); setError(''); return saved;
  }
  function update(change: Partial<Pick<MarkdownDocument, 'title' | 'body' | 'groupId' | 'order'>>) {
    const current = draftRef.current;
    if (!current) return;
    const next = { ...current, ...change };
    draftRef.current = next; setDraft(next);
  }
  async function flush(automatic = false): Promise<boolean> {
    if (pending.current) { if (!(await pending.current)) return false; return flush(automatic); }
    const current = draftRef.current;
    if (!ready || conflict) return false;
    if (!current || fingerprint(current) === cleanRef.current) { setError(''); return true; }
    const savingDoc = { ...current, updatedAt: new Date().toISOString() };
    setSaving(true);
    const task = (async () => {
      try {
        const base = snapshotRef.current;
        await write({ ...base, documents: base.documents.map(doc => doc.id === savingDoc.id ? savingDoc : doc) });
        cleanRef.current = fingerprint(savingDoc); setClean(cleanRef.current);
        setSaveNotice(previous => ({ sequence: (previous?.sequence ?? 0) + 1, text: automatic ? '文書を自動保存しました。' : '文書を保存しました。' }));
        if (fingerprint(draftRef.current) === fingerprint(current)) { draftRef.current = savingDoc; setDraft(savingDoc); }
        return true;
      } catch (cause) { setError(`保存できませんでした。編集中の内容は保持しています。${message(cause)}`); return false; }
      finally { pending.current = null; setSaving(false); }
    })();
    pending.current = task;
    const succeeded = await task;
    if (succeeded && fingerprint(draftRef.current) !== cleanRef.current) return flush(automatic);
    return succeeded;
  }
  useUnsavedChanges(dirty, flush);
  useEffect(() => {
    if (!ready || !dirty || error || conflict || composing) return;
    const timer = window.setTimeout(() => { void flush(true); }, 800);
    return () => window.clearTimeout(timer);
  }, [draft, ready, dirty, error, conflict, composing]);
  useEffect(() => {
    if (!ready) return;
    const refresh = () => { void loadMarkdownSnapshot().then(next => {
      if (next.revision <= snapshotRef.current.revision || pending.current) return;
      if (fingerprint(draftRef.current) !== cleanRef.current) { setConflict(true); setError('別のタブで文書が更新されています。上書きせず、編集中の内容を保持しています。必要ならMDを書き出してから読み直してください。'); return; }
      const selected = draftRef.current?.id; install(next); open(next.documents.find(doc => doc.id === selected) ?? null);
    }).catch(cause => setError(message(cause))); };
    window.addEventListener('focus', refresh);
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(MARKDOWN_STORAGE_CHANNEL) : null;
    if (channel) channel.onmessage = refresh;
    return () => { window.removeEventListener('focus', refresh); channel?.close(); };
  }, [ready]);
  async function select(id: string) { if (id === draftRef.current?.id) return true; if (!(await flush())) return false; open(snapshotRef.current.documents.find(doc => doc.id === id) ?? null); return true; }
  async function mutate(operation: (current: MarkdownSnapshot) => MarkdownSnapshot, selectedId?: string | null) {
    if (!(await flush()) || !ready || conflict) return false;
    try {
      const next = await write(operation(snapshotRef.current));
      const id = selectedId === undefined ? draftRef.current?.id : selectedId;
      open(next.documents.find(doc => doc.id === id) ?? null); return true;
    } catch (cause) { setError(`操作を保存できませんでした。元の記録と入力は保持しています。${message(cause)}`); return false; }
  }
  async function reload() {
    try { const data = await loadMarkdownSnapshot(); const id = draftRef.current?.id; install(data); open(data.documents.find(doc => doc.id === id) ?? null); setReady(true); setError(''); setConflict(false); }
    catch (cause) { setError(message(cause)); }
  }
  return { setComposing, getSnapshot: () => snapshotRef.current, snapshot, draft, view, setView, ready, saving, saveNotice, dirty, error, viewError, conflict, update, flush, select, mutate, reload };
}
function message(cause: unknown) { return cause instanceof Error ? cause.message : 'ブラウザの保存設定・空き容量を確認してください。'; }

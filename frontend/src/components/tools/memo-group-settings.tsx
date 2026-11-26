'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { validateMemoGroupName } from '@/lib/memo-utils';
import type { GroupRecord } from '@/lib/tool-models';
import styles from './memo-tool.module.css';

export function MemoGroupSettings({ group, groups, busy, storageError, onSave, onDelete, onCreate, onClose, itemName = 'メモ' }: {
  itemName?: string;
  group: GroupRecord | null;
  groups: GroupRecord[];
  busy: boolean;
  storageError: string | null;
  onSave: (next: GroupRecord) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
  onCreate: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(group?.name ?? '未分類');
  const [color, setColor] = useState(group?.color ?? '#8293a6');
  const [error, setError] = useState('');
  const [baseline, setBaseline] = useState(JSON.stringify(group));
  const conflict = JSON.stringify(group) !== baseline;
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!group || busy || storageError) return;
    if (conflict) return;
    let clean: string;
    try { clean = validateMemoGroupName(name, groups, group.id); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'グループ名を確認してください。'); return; }
    if (!/^#[0-9a-f]{6}$/i.test(color)) { setError('グループの色を選んでください。'); return; }
    setError('');
    if (await onSave({ ...group, name: clean, color })) onClose();
  }
  return <dialog ref={dialog} className={styles.settingsDialog} aria-labelledby="memo-group-settings-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className={styles.dialogHeading}><h2 id="memo-group-settings-title">{group ? 'グループ設定' : '未分類の設定'}</h2><button type="button" aria-label="グループ設定を閉じる" disabled={busy} onClick={onClose}>×</button></div>
    {group ? <form onSubmit={(event) => void submit(event)}>
      <label className={styles.dialogLabel} htmlFor="memo-group-settings-name">グループ名</label><input id="memo-group-settings-name" value={name} maxLength={40} disabled={busy || Boolean(storageError) || conflict} onChange={(event) => setName(event.target.value)} />
      <label className={styles.colorLabel}>色<input type="color" aria-label="グループ設定の色" value={color} disabled={busy || Boolean(storageError) || conflict} onChange={(event) => setColor(event.target.value)} /></label>
      {conflict && <div className={styles.conflict} role="alert">別の画面でグループが変更されました。<button type="button" className="button-secondary" disabled={busy} onClick={() => { setName(group.name); setColor(group.color); setBaseline(JSON.stringify(group)); setError(''); }}>最新の設定を読み直す</button></div>}
      {(error || storageError) && <p className={styles.error} role="alert">{error || storageError}</p>}
      <div className={styles.actions}><button type="submit" className="button-link" disabled={busy || Boolean(storageError) || conflict}>グループ設定を保存</button><button type="button" className="button-secondary" disabled={busy} onClick={onClose}>キャンセル</button></div>
      <button type="button" className={styles.deleteButton} disabled={busy || Boolean(storageError) || conflict} onClick={() => void onDelete().then((deleted) => { if (deleted) onClose(); })}>グループを削除</button><p className={styles.saveHint}>削除しても{itemName}は残り、未分類に移ります。</p>
    </form> : <><p>グループを指定していない{itemName}の置き場所です。</p><div className={styles.actions}><button type="button" className="button-link" disabled={busy || Boolean(storageError) || conflict} onClick={() => { onClose(); onCreate(); }}>未分類に{itemName}を追加</button><button type="button" className="button-secondary" onClick={onClose}>閉じる</button></div></>}
  </dialog>;
}

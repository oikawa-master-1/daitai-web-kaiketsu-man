'use client';

import { useEffect, useRef } from 'react';
import styles from './memo-tool.module.css';

export function MarkdownBackupConfirm({ groups, documents, busy, error, onConfirm, onClose }: { groups: number; documents: number; busy: boolean; error: string; onConfirm: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  return <dialog ref={dialog} className={styles.settingsDialog} aria-labelledby="markdown-backup-confirm-title" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className={styles.dialogHeading}><h2 id="markdown-backup-confirm-title">バックアップの読み込み</h2><button type="button" aria-label="読み込み確認を閉じる" disabled={busy} onClick={onClose}>×</button></div>
    <p>{groups}グループ・{documents}文書を読み込みます。同じIDは更新し、それ以外の文書は残します。</p><p>編集中の変更は保存してから読み込みます。復元前の書き出しをおすすめします。</p>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <div className={styles.actions}><button type="button" className="button-link" disabled={busy} onClick={onConfirm}>読み込む</button><button type="button" className="button-secondary" disabled={busy} onClick={onClose}>キャンセル</button></div>
  </dialog>;
}

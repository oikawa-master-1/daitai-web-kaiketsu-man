'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { readRecords, storageMessage, writeStores } from '@/lib/browser-storage';
import { backupCount, mergeMemoBackup, parseBackup, type BackupKind, type ToolBackupData } from '@/lib/tool-backup';
import type { CalendarRecord, GroupRecord, MemoRecord } from '@/lib/tool-models';
import type { ExpenseRecord } from '@/lib/expense-utils';
import type { MonthlyBudgetRecord } from '@/lib/dashboard-utils';
import type { StudyQuestion, StudyCategoryRecord, StudyReviewRecord } from '@/lib/study-utils';

export function ToolBackup({ kind, disabled = false, beforeImport, onImported, onBusyChange }: { kind: BackupKind; disabled?: boolean; beforeImport?: () => boolean; onImported: () => void | Promise<void>; onBusyChange?: (busy: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);

  const download = async () => {
    if (busyRef.current || disabled) return;
    busyRef.current = true; setBusy(true); onBusyChange?.(true); setError(''); setMessage('');
    try {
      const common = { app: 'daitai-web-kaiketsu-man' as const, version: 1 as const, exportedAt: new Date().toISOString() };
      const backup: ToolBackupData = kind === 'memo'
        ? { ...common, kind, data: { memos: await readRecords<MemoRecord>('memos'), groups: await readRecords<GroupRecord>('memo-groups') } }
        : kind === 'calendar' ? { ...common, kind, data: { entries: await readRecords<CalendarRecord>('calendar') } }
        : kind === 'expense' ? { ...common, kind, data: { entries: await readRecords<ExpenseRecord>('expenses'), budget: (await readRecords<MonthlyBudgetRecord>('expense-settings'))[0] ?? null } }
        : { ...common, kind, data: {
          questions: await readRecords<StudyQuestion>('study-questions'),
          categories: await readRecords<StudyCategoryRecord>('study-categories'),
          review: await readRecords<StudyReviewRecord>('study-review'),
        } };
      parseBackup(backup, kind);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      if (blob.size > 10 * 1024 * 1024) throw new Error('バックアップが10MBを超えています。本文を手元にも控え、記録の量を確認してください。');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = `web-kaiketsu-${kind}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('保存済みデータのJSONを書き出しました。編集中で未保存の内容は含まれません。');
    } catch (cause) { setError(storageMessage(cause)); }
    finally { busyRef.current = false; setBusy(false); onBusyChange?.(false); }
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || busyRef.current || disabled) return;
    busyRef.current = true; setBusy(true); onBusyChange?.(true); setError(''); setMessage('');
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('10MB以下のJSONファイルを選んでください。');
      const backup = parseBackup(JSON.parse(await file.text()), kind);
      const count = backupCount(backup);
      if (beforeImport && !beforeImport()) return;
      const label = { memo: 'メモ', calendar: '日別記録', expense: '収支記録', study: '学習問題' }[kind];
      const budgetNotice = backup.kind === 'expense' && Object.hasOwn(backup.data, 'budget') ? (backup.data.budget === null ? '月予算の設定は解除されます。' : '月予算もファイルの設定で更新します。') : '';
      if (!window.confirm(`${count}件の${label}を読み込みます。${budgetNotice}同じ${kind === 'calendar' ? '日付' : 'ID'}はファイルの内容で更新し、それ以外の既存データは残します。読み込みますか？`)) return;
      if (backup.kind === 'memo') {
        const merged = mergeMemoBackup(backup, await readRecords<GroupRecord>('memo-groups'));
        await writeStores({ memos: { records: merged.memos }, 'memo-groups': { records: merged.groups } });
      } else if (backup.kind === 'calendar') await writeStores({ calendar: { records: backup.data.entries } });
      else if (backup.kind === 'expense') await writeStores({
        expenses: { records: backup.data.entries },
        ...(Object.hasOwn(backup.data, 'budget') ? { 'expense-settings': backup.data.budget === null ? { deleteIds: ['monthly-budget'] } : { records: [backup.data.budget!] } } : {}),
      });
      else await writeStores({
        'study-questions': { records: backup.data.questions },
        ...(backup.data.categories ? { 'study-categories': { records: backup.data.categories } } : {}),
        ...(backup.data.review ? { 'study-review': { records: backup.data.review } } : {}),
      });
      await onImported();
      setMessage(`${count}件の記録をこのブラウザ内に読み込みました。`);
    } catch (cause) { setError(cause instanceof SyntaxError ? 'JSONとして読み取れませんでした。書き出したファイルを確認してください。' : storageMessage(cause)); }
    finally { busyRef.current = false; setBusy(false); onBusyChange?.(false); }
  };

  return <details className="tool-backup">
    <summary>バックアップ・JSONの読み込み</summary>
    <p>データはこの端末・ブラウザ内に保存されます。端末やドメインを変える前に書き出してください。サイトデータを削除すると記録も消えます。自動同期はありません。</p>
    <div className="tool-backup-actions">
      <button type="button" className="button-secondary" disabled={disabled || busy} onClick={() => void download()}>JSONを書き出す</button>
      <button type="button" className="button-secondary" disabled={disabled || busy} onClick={() => input.current?.click()}>JSONを読み込む</button>
      <input className="sr-only" type="file" ref={input} accept="application/json,.json" aria-label="バックアップJSONを選択" onChange={(event) => void importFile(event)} disabled={disabled || busy} />
    </div>
    <p className="tool-hint">保存済みデータが対象です。読み込みは同じID・日付を更新し、それ以外の記録は残します。{kind === 'memo' && 'メモでは同名グループをまとめます。'}{kind === 'expense' && '月予算も書き出します。読み込みは予算ありなら更新、予算nullなら解除、旧形式で予算項目がなければ現在の設定を残します。'}ファイルは10MB・各種類5,000件までです。ファイルを外部へ送信しません。</p>
    {busy && <p role="status">処理しています…</p>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert" className="tool-error">{error}</p>}
  </details>;
}

'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRecords } from '@/lib/use-records';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import { formatDateKey, shiftCalendarMonth } from '@/lib/calendar-utils';
import { categoryExpenses, expenseTotals, formatYen, monthlyExpenses, parseExpenseRecord, parseYen, type ExpenseRecord } from '@/lib/expense-utils';
import { ToolBackup } from './tool-backup';
import styles from './expense-tool.module.css';

type Draft = { date: string; kind: ExpenseRecord['kind']; amount: string; category: string; note: string };
type Editor = { id: string | null; createdAt: string | null; version: string | null; draft: Draft; clean: string };
const serialize = (value: unknown) => JSON.stringify(value);
const blank = (date: string): Editor => { const draft: Draft = { date, kind: 'expense', amount: '', category: 'その他', note: '' }; return { id: null, createdAt: null, version: null, draft, clean: serialize(draft) }; };
const edit = (record: ExpenseRecord): Editor => { const draft: Draft = { date: record.date, kind: record.kind, amount: String(record.amount), category: record.category, note: record.note }; return { id: record.id, createdAt: record.createdAt, version: serialize(record), draft, clean: serialize(draft) }; };

export function ExpenseTool() {
  const data = useRecords<ExpenseRecord>('expenses');
  const [today, setToday] = useState('');
  const [month, setMonth] = useState('');
  const [editor, setEditor] = useState<Editor>(() => blank(''));
  const [kindFilter, setKindFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [validation, setValidation] = useState('');
  const dirty = serialize(editor.draft) !== editor.clean;
  useUnsavedChanges(dirty);
  const unavailable = data.loading || data.saving || backupBusy || Boolean(data.error);
  const current = editor.id ? data.records.find((record) => record.id === editor.id) : undefined;
  const conflict = Boolean(editor.id && !data.loading && !data.error && (!current || (dirty && serialize(current) !== editor.version)));
  const monthRows = useMemo(() => monthlyExpenses(data.records, month), [data.records, month]);
  const totals = useMemo(() => expenseTotals(monthRows), [monthRows]);
  const categories = useMemo(() => [...new Set(monthRows.map((record) => record.category))].sort((a, b) => a.localeCompare(b, 'ja')), [monthRows]);
  const byCategory = useMemo(() => categoryExpenses(monthRows), [monthRows]);
  const rows = monthRows.filter((record) => (kindFilter === 'all' || record.kind === kindFilter) && (!categoryFilter || record.category === categoryFilter));

  useEffect(() => { const date = formatDateKey(new Date()); setToday(date); setMonth(date.slice(0, 7)); setEditor(blank(date)); }, []);
  useEffect(() => {
    if (current && !dirty && !data.saving && !backupBusy && serialize(current) !== editor.version) setEditor(edit(current));
  }, [current, dirty, data.saving, backupBusy, editor.version]);

  const discard = () => !dirty || window.confirm('保存していない変更があります。変更を破棄して続けますか？');
  const fresh = (nextMonth = month) => {
    setEditor(blank(today.startsWith(`${nextMonth}-`) ? today : `${nextMonth}-01`)); setMessage(''); setValidation('');
  };
  const changeMonth = (next: string) => {
    if (unavailable || !/^\d{4}-(0[1-9]|1[0-2])$/.test(next) || !discard()) return;
    setMonth(next); setCategoryFilter(''); fresh(next);
  };
  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => { setEditor((state) => ({ ...state, draft: { ...state.draft, [key]: value } })); setMessage(''); setValidation(''); };
  const choose = (record: ExpenseRecord) => {
    if (unavailable || editor.id === record.id || !discard()) return;
    setEditor(edit(record)); setMessage(''); setValidation('');
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (unavailable || conflict) return;
    try {
      const now = new Date().toISOString();
      const record = parseExpenseRecord({ ...editor.draft, amount: parseYen(editor.draft.amount), id: editor.id ?? crypto.randomUUID(), createdAt: editor.createdAt ?? now, updatedAt: now });
      if (await data.save(record)) { setEditor(edit(record)); setMonth(record.date.slice(0, 7)); setKindFilter('all'); setCategoryFilter(''); setValidation(''); setMessage('このブラウザに収支記録を保存しました。'); }
    } catch (cause) { setValidation(cause instanceof Error ? cause.message : '入力内容を確認してください。'); }
  };
  const remove = async () => {
    if (unavailable || conflict || !editor.id || !window.confirm('この収支記録を削除しますか？編集中の変更も破棄されます。')) return;
    if (await data.remove(editor.id)) { fresh(); setMessage('収支記録を削除しました。'); }
  };

  if (!today) return <p role="status">支出管理を準備しています…</p>;
  return <section className={styles.root} aria-label="収支記録">
    <p className={styles.notice}>収入・支出を円単位で記録します。データはこのブラウザ内に保存され、ほかの端末とは同期されません。</p>
    {data.loading && <p role="status">記録を読み込んでいます…</p>}
    {data.error && <div className={styles.error} role="alert"><p>{data.error}</p><p>編集中の内容は残しています。</p><button type="button" onClick={() => void data.reload()} disabled={data.saving || backupBusy}>保存先を再確認</button></div>}
    <div className={styles.toolbar}>
      <label htmlFor="expense-month">表示する月<input id="expense-month" type="month" value={month} onChange={(event) => changeMonth(event.target.value)} disabled={unavailable} /></label>
      <div className={styles.actions}><button type="button" aria-label="前の月" onClick={() => changeMonth(shiftCalendarMonth(month, -1))} disabled={unavailable}>前月</button><button type="button" onClick={() => changeMonth(formatDateKey(new Date()).slice(0, 7))} disabled={unavailable}>今月</button><button type="button" aria-label="次の月" onClick={() => changeMonth(shiftCalendarMonth(month, 1))} disabled={unavailable}>翌月</button></div>
    </div>
    <dl className={styles.totals}><div><dt>収入合計</dt><dd>{formatYen(totals.income)}</dd></div><div><dt>支出合計</dt><dd>{formatYen(totals.expense)}</dd></div><div><dt>収支差額</dt><dd className={totals.balance < 0 ? styles.negative : undefined}>{formatYen(totals.balance)}</dd></div></dl>
    <div className={styles.workspace}>
      <section className={styles.listPane} aria-labelledby="expense-list-heading">
        <h2 id="expense-list-heading">この月の記録</h2>
        <div className={styles.filters}><label>一覧の区分<select value={kindFilter} onChange={(event) => setKindFilter(event.target.value)}><option value="all">すべて</option><option value="income">収入</option><option value="expense">支出</option></select></label><label>一覧のカテゴリ<select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">すべて</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label></div>
        <p className={styles.hint}>{rows.length}件・上の合計は絞り込み前の月全体です</p>
        {!data.loading && !data.error && rows.length === 0 && <p className={styles.empty}>この条件の記録はありません。右の入力欄から追加できます。</p>}
        <ul className={styles.entries}>{rows.map((record) => <li key={record.id} className={record.id === editor.id ? styles.selected : ''}><div className={styles.rowTop}><time dateTime={record.date}>{record.date.slice(5).replace('-', '/')}</time><span className={record.kind === 'income' ? styles.income : styles.expense}>{record.kind === 'income' ? '収入' : '支出'}</span><strong>{formatYen(record.amount)}</strong></div><p className={styles.category}>{record.category}</p>{record.note && <p className={styles.rowNote}>{record.note}</p>}<button type="button" onClick={() => choose(record)} disabled={unavailable} aria-label={`記録を編集：${record.date} ${record.category} ${formatYen(record.amount)}`}>編集</button></li>)}</ul>
        {byCategory.length > 0 && <div className={styles.categoryTotals}><h3>カテゴリ別支出</h3><dl>{byCategory.map((item) => <div key={item.category}><dt>{item.category}</dt><dd>{formatYen(item.amount)}</dd></div>)}</dl></div>}
      </section>
      <section className={styles.editor} aria-labelledby="expense-editor-heading">
        <div className={styles.editorHeading}><h2 id="expense-editor-heading">{editor.id ? '記録を編集' : '新しい記録'}</h2><button type="button" onClick={() => { if (!unavailable && discard()) fresh(); }} disabled={unavailable}>新しい記録</button></div>
        {dirty && <p className={styles.hint}>編集中の変更は未保存です。</p>}
        {conflict && <div className={styles.conflict} role="alert"><strong>この記録は、ほかの画面で更新または削除されています。</strong><p>入力は残しています。必要な内容を手元へ控えてから、最新版を読み直してください。</p><button type="button" disabled={unavailable} onClick={() => { if (discard()) { if (current) setEditor(edit(current)); else fresh(); setValidation(''); } }}>最新版を読み直す</button></div>}
        <form onSubmit={(event) => void save(event)} noValidate>
          <fieldset disabled={unavailable} className={styles.fields}><legend className="sr-only">収支の入力</legend>
            <label>日付<input type="date" value={editor.draft.date} onChange={(event) => update('date', event.target.value)} /></label>
            <label>区分<select value={editor.draft.kind} onChange={(event) => update('kind', event.target.value as Draft['kind'])}><option value="expense">支出</option><option value="income">収入</option></select></label>
            <label>金額（円）<input type="text" inputMode="numeric" value={editor.draft.amount} maxLength={10} placeholder="例：1200" onChange={(event) => update('amount', event.target.value)} /></label>
            <label>カテゴリ<input type="text" value={editor.draft.category} list="expense-category-options" maxLength={40} onChange={(event) => update('category', event.target.value)} /></label>
            <datalist id="expense-category-options">{[...new Set(['食費', '交通費', '生活費', 'その他', '給与', ...data.records.map((record) => record.category)])].map((category) => <option value={category} key={category} />)}</datalist>
            <label htmlFor="expense-note">メモ</label><textarea id="expense-note" rows={3} maxLength={200} value={editor.draft.note} onChange={(event) => update('note', event.target.value)} aria-describedby="expense-note-count" /><span id="expense-note-count" className={styles.hint}>{editor.draft.note.length}/200文字</span>
            {validation && <p className={styles.error} role="alert">{validation}</p>}
            <div className={styles.actions}><button className={styles.primary} type="submit" disabled={!dirty || conflict}>{data.saving ? '保存中…' : editor.id ? '変更を保存' : '記録を追加'}</button>{editor.id && <button type="button" className={styles.delete} disabled={conflict} onClick={() => void remove()}>記録を削除</button>}</div>
          </fieldset>
        </form>
        <p className={styles.hint}>自動保存は行いません。金額は整数の円で入力してください。</p>
        <p role="status">{message}</p>
      </section>
    </div>
    <ToolBackup kind="expense" disabled={unavailable} beforeImport={discard} onBusyChange={setBackupBusy} onImported={async () => { await data.reload(); fresh(); setMessage('読み込んだ収支記録を反映しました。'); }} />
  </section>;
}

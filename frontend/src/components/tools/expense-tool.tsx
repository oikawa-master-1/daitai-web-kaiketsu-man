'use client';

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useRecords } from '@/lib/use-records';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import { formatDateKey, shiftCalendarMonth } from '@/lib/calendar-utils';
import { categoryExpenses, expenseTotals, formatYen, monthlyExpenses, parseExpenseRecord, parseYen, recentExpenseNotes, type ExpenseRecord } from '@/lib/expense-utils';
import { ToolBackup } from './tool-backup';
import styles from './expense-tool.module.css';

type Draft = {
  date: string;
  kind: ExpenseRecord['kind'];
  amount: string;
  category: string;
  newCategory: boolean;
  note: string;
};
type Editing = { original: ExpenseRecord; draft: Draft };
const DEFAULT_CATEGORIES = ['食費', '交通費', '生活費', 'その他', '給与'];
const serialize = (value: unknown) => JSON.stringify(value);

function blank(date: string): Draft {
  return { date, kind: 'expense', amount: '', category: 'その他', newCategory: false, note: '' };
}
function edit(record: ExpenseRecord): Editing {
  const { date, kind, amount, category, note } = record;
  return { original: record, draft: { date, kind, amount: String(amount), category, newCategory: false, note } };
}

function ExpenseNote({ id, note, options, onChange, compact }: {
  id: string;
  note: string;
  options: string[];
  compact?: boolean;
  onChange: (note: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLSpanElement>(null);
  const [focused, setFocused] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = `${id}-history`;
  const candidates = useMemo(() => {
    const query = note.trim().toLocaleLowerCase('ja');
    return options.filter(option => option.toLocaleLowerCase('ja').includes(query)).slice(0, 10);
  }, [note, options]);
  const showSuggestions = suggesting && candidates.length > 0;
  const [expandedFocused, setExpandedFocused] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const expanded = compact && focused && !dismissed && (overflow || expandedFocused);

  useEffect(() => {
    if (!suggesting) return;
    const dismissOutside = (event: MouseEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setSuggesting(false);
    };
    document.addEventListener('click', dismissOutside);
    return () => document.removeEventListener('click', dismissOutside);
  }, [suggesting]);

  useEffect(() => {
    const field = input.current;
    const text = measure.current;
    if (!field || !text) return;
    const update = () => {
      const { paddingLeft, paddingRight } = getComputedStyle(field);
      const available = field.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight) - (options.length ? 18 : 0);
      setOverflow(text.getBoundingClientRect().width > available);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(field);
    observer.observe(text);
    return () => observer.disconnect();
  }, [options.length]);

  useEffect(() => {
    if (showSuggestions && active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, showSuggestions, listId]);

  const updateNote = (value: string) => {
    setDismissed(false);
    setSuggesting(true);
    setActive(-1);
    onChange(compact ? value.replace(/[\r\n]+/g, ' ') : value);
  };
  return (
    <div
      ref={container}
      className={styles.compactNote}
      onFocus={(event) => {
        setFocused(true);
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
          setSuggesting(true);
          setActive(-1);
        }
      }}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        setFocused(false);
        setExpandedFocused(false);
        setDismissed(false);
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Tab') setSuggesting(false);
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          setSuggesting(false);
          setDismissed(true);
          setExpandedFocused(false);
          return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          if (!candidates.length) return;
          event.preventDefault();
          setSuggesting(true);
          setActive(current => event.key === 'ArrowDown'
            ? (current + 1) % candidates.length
            : (current <= 0 ? candidates.length : current) - 1);
        }
        if (event.key === 'Enter' && showSuggestions && active >= 0 && candidates[active]) {
          event.preventDefault();
          onChange(candidates[active]);
          setSuggesting(false);
          setActive(-1);
        }
      }}
    >
      {compact ? (
        <input ref={input} id={id} type="text" role="combobox" aria-autocomplete="list"
          aria-expanded={showSuggestions} aria-controls={listId}
          aria-activedescendant={showSuggestions && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off" maxLength={200} value={note}
          onClick={() => { setSuggesting(true); setActive(-1); }}
          onChange={(event) => updateNote(event.target.value)} placeholder="入力・過去のメモから選択" />
      ) : (
        <textarea id={id} rows={3} role="combobox" aria-autocomplete="list"
          aria-expanded={showSuggestions} aria-controls={listId}
          aria-activedescendant={showSuggestions && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off" maxLength={200} value={note}
          onClick={() => { setSuggesting(true); setActive(-1); }}
          onChange={(event) => updateNote(event.target.value)} placeholder="入力・過去のメモから選択" />
      )}
      <span className={styles.noteMeasureFrame} aria-hidden="true">
        <span ref={measure} className={styles.noteMeasure}>{note}</span>
      </span>
      {(expanded || showSuggestions) && (
        <div className={styles.notePopover}>
          {expanded && (
            <div className={styles.noteExpansion}>
              <textarea aria-label="長いメモを編集" role="combobox" aria-autocomplete="list" aria-expanded={showSuggestions} aria-controls={listId} aria-activedescendant={showSuggestions && active >= 0 ? `${listId}-${active}` : undefined} value={note} maxLength={200} rows={3} onFocus={() => setExpandedFocused(true)} onChange={(event) => updateNote(event.target.value)} />
            </div>
          )}
          {showSuggestions && (
            <ul id={listId} className={styles.noteSuggestions} role="listbox" aria-label="過去のメモ">
              {candidates.map((candidate, index) => (
                <li key={candidate} id={`${listId}-${index}`} role="option" aria-selected={active === index}
                  onPointerDown={event => event.preventDefault()}
                  onClick={() => {
                    onChange(candidate);
                    setSuggesting(false);
                    setActive(-1);
                  }}>{candidate}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function ExpenseFields({ draft, categories, disabled, compact, noteOptions = [], onChange, children }: {
  draft: Draft;
  categories: string[];
  disabled: boolean;
  compact?: boolean;
  noteOptions?: string[];
  onChange: (next: Partial<Draft>) => void;
  children: ReactNode;
}) {
  const noteId = useId();
  const categoryId = useId();
  const previousCategory = useRef(draft.category);
  const options = !draft.newCategory && !categories.includes(draft.category)
    ? [...categories, draft.category]
    : categories;

  return (
    <fieldset disabled={disabled} className={`${styles.fields} ${compact ? styles.addFields : ''}`}>
      <legend className="sr-only">収支の入力</legend>
      <label>日付<input type="date" value={draft.date} onChange={(event) => onChange({ date: event.target.value })} /></label>
      <div className={styles.categoryField}>
        <label htmlFor={categoryId}>カテゴリ</label>
        {draft.newCategory ? (
          <div className={styles.categoryInput}>
            <input id={categoryId} type="text" value={draft.category} maxLength={40} placeholder="新しいカテゴリを入力…" autoFocus onChange={(event) => onChange({ category: event.target.value })} />
            <button type="button" aria-label="カテゴリ一覧に戻る" title="カテゴリ一覧に戻る" onClick={() => onChange({ newCategory: false, category: previousCategory.current })}>×</button>
          </div>
        ) : (
          <select id={categoryId} value={`category:${draft.category}`} onChange={(event) => {
            const value = event.target.value;
            if (value === 'new') {
              previousCategory.current = draft.category;
              onChange({ newCategory: true, category: '' });
            } else {
              onChange({ category: value.slice('category:'.length) });
            }
          }}>
            {options.map(category => <option key={category} value={`category:${category}`}>{category}</option>)}
            <option value="new">＋ 新しいカテゴリ</option>
          </select>
        )}
      </div>
      <div className={styles.noteField}>
        <label htmlFor={noteId}>メモ</label>
        <ExpenseNote id={noteId} note={draft.note} options={noteOptions} compact={compact} onChange={(note) => onChange({ note })} />
      </div>
      <label>金額（円）<input type="text" inputMode="numeric" value={draft.amount} maxLength={10} placeholder="例：1200" onChange={(event) => onChange({ amount: event.target.value })} /></label>
      <label>区分
        <select value={draft.kind} onChange={(event) => onChange({ kind: event.target.value as Draft['kind'] })}>
          <option value="expense">支出</option>
          <option value="income">収入</option>
        </select>
      </label>
      {children}
    </fieldset>
  );
}

function ExpenseGraph({ totals, byCategory }: {
  totals: ReturnType<typeof expenseTotals>;
  byCategory: ReturnType<typeof categoryExpenses>;
}) {
  const maxFlow = Math.max(1, totals.income, totals.expense, Math.abs(totals.balance));
  const maxCategory = byCategory[0]?.amount ?? 1;
  return (
    <section className={styles.graph} aria-labelledby="expense-graph-heading">
      <h2 id="expense-graph-heading">収支グラフ</h2>
      <div className={styles.graphRows}>
        {[
          { label: '収入', amount: totals.income, tone: styles.incomeBar },
          { label: '支出', amount: totals.expense, tone: styles.expenseBar },
          { label: '収支差額', amount: totals.balance, tone: totals.balance < 0 ? styles.expenseBar : styles.balanceBar },
        ].map(({ label, amount, tone }) => (
          <div className={styles.graphRow} key={label}>
            <span>{label}</span><meter className={tone} min={0} max={maxFlow} value={Math.abs(amount)} aria-hidden="true" /><strong>{formatYen(amount)}</strong>
          </div>
        ))}
      </div>
      <h3>カテゴリ別支出</h3>
      {byCategory.length > 0 ? (
        <div className={styles.graphRows}>{byCategory.map(({ category, amount }) => (
          <div className={styles.graphRow} key={category}>
            <span>{category}</span><meter className={styles.categoryBar} min={0} max={maxCategory} value={amount} aria-hidden="true" /><strong>{formatYen(amount)}</strong>
          </div>
        ))}</div>
      ) : <p className={styles.hint}>今月の支出がありません。</p>}
    </section>
  );
}

export function ExpenseTool() {
  const data = useRecords<ExpenseRecord>('expenses');
  const [today, setToday] = useState('');
  const [month, setMonth] = useState('');
  const [addition, setAddition] = useState(() => blank(''));
  const [addBaseline, setAddBaseline] = useState(() => blank(''));
  const [editing, setEditing] = useState<Editing | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [addError, setAddError] = useState('');
  const [editError, setEditError] = useState('');
  const addDirty = serialize(addition) !== serialize(addBaseline);
  const editDirty = editing !== null && serialize(editing.draft) !== serialize(edit(editing.original).draft);
  useUnsavedChanges(addDirty || editDirty);
  const unavailable = data.loading || data.saving || backupBusy || Boolean(data.error);
  const current = editing && data.records.find(record => record.id === editing.original.id);
  const conflict = Boolean(editing && !data.loading && !data.error &&
    (!current || (editDirty && serialize(current) !== serialize(editing.original))));
  const monthRows = useMemo(() => monthlyExpenses(data.records, month), [data.records, month]);
  const totals = useMemo(() => expenseTotals(monthRows), [monthRows]);
  const monthCategories = useMemo(() => [...new Set(monthRows.map(record => record.category))].sort((a, b) => a.localeCompare(b, 'ja')), [monthRows]);
  const categoryOptions = useMemo(() => [...new Set([...DEFAULT_CATEGORIES, ...data.records.map(record => record.category)])].sort((a, b) => a.localeCompare(b, 'ja')), [data.records]);
  const byCategory = useMemo(() => categoryExpenses(monthRows), [monthRows]);
  const noteOptions = useMemo(() => recentExpenseNotes(data.records), [data.records]);
  const activeFilter = monthCategories.includes(categoryFilter) ? categoryFilter : '';
  const rows = activeFilter ? monthRows.filter(record => record.category === activeFilter) : monthRows;

  useEffect(() => {
    const date = formatDateKey(new Date());
    setToday(date);
    setMonth(date.slice(0, 7));
    setAddition(blank(date));
    setAddBaseline(blank(date));
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (editing && !element.open) element.showModal();
    if (!editing && element.open) element.close();
  }, [editing]);
  useEffect(() => {
    if (editing && current && !editDirty && !data.saving && !backupBusy && serialize(current) !== serialize(editing.original)) {
      setEditing(edit(current));
    }
  }, [editing, current, editDirty, data.saving, backupBusy]);

  const confirmDiscard = (dirty: boolean) => !dirty || window.confirm('保存していない変更があります。変更を破棄して続けますか？');
  const resetAddition = (nextMonth: string) => {
    const next = blank(today.startsWith(`${nextMonth}-`) ? today : `${nextMonth}-01`);
    setAddition(next);
    setAddBaseline(next);
    setAddError('');
  };
  const changeMonth = (next: string) => {
    if (unavailable || next === month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(next) || !confirmDiscard(addDirty)) return;
    setMonth(next);
    setCategoryFilter('');
    setMessage('');
    resetAddition(next);
  };
  const closeEditor = () => {
    if (data.saving || !confirmDiscard(editDirty)) return;
    setEditing(null);
    setEditError('');
  };

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (unavailable) return;
    try {
      const now = new Date().toISOString();
      const record = parseExpenseRecord({ ...addition, amount: parseYen(addition.amount), id: crypto.randomUUID(), createdAt: now, updatedAt: now });
      if (await data.save(record)) {
        const next: Draft = { ...addition, category: record.category, newCategory: false, amount: '', note: '' };
        setAddition(next);
        setAddBaseline(next);
        setMonth(record.date.slice(0, 7));
        setCategoryFilter('');
        setAddError('');
        setMessage('明細を追加しました。');
      }
    } catch (cause) { setAddError(cause instanceof Error ? cause.message : '入力内容を確認してください。'); }
  };
  const saveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (unavailable || conflict || !editing || !editDirty) return;
    try {
      const record = parseExpenseRecord({ ...editing.original, ...editing.draft, amount: parseYen(editing.draft.amount), updatedAt: new Date().toISOString() });
      if (await data.save(record)) {
        setEditing(null);
        setEditError('');
        setMessage('明細を更新しました。');
      }
    } catch (cause) { setEditError(cause instanceof Error ? cause.message : '入力内容を確認してください。'); }
  };
  const remove = async () => {
    if (unavailable || conflict || !editing || !window.confirm('この収支記録を削除しますか？')) return;
    if (await data.remove(editing.original.id)) {
      setEditing(null);
      setEditError('');
      setMessage('収支記録を削除しました。');
    }
  };

  const storageError = data.error && (
    <div className={styles.error} role="alert">
      <p>{data.error}</p><p>編集中の内容は残しています。</p>
      <button type="button" onClick={() => void data.reload()} disabled={data.saving || backupBusy}>保存先を再確認</button>
    </div>
  );

  if (!today) return <p role="status">支出管理を準備しています…</p>;
  return (
    <section className={styles.root} aria-label="収支記録">
      <p className={styles.notice}>収入・支出を円単位で記録します。データはこのブラウザ内に保存され、ほかの端末とは同期されません。</p>
      {data.loading && <p role="status">記録を読み込んでいます…</p>}
      {!editing && storageError}
      <div className={styles.toolbar}>
        <label htmlFor="expense-month">表示する月<input id="expense-month" type="month" value={month} onChange={(event) => changeMonth(event.target.value)} disabled={unavailable} /></label>
        <div className={styles.actions}>
          <button type="button" aria-label="前の月" onClick={() => changeMonth(shiftCalendarMonth(month, -1))} disabled={unavailable}>前月</button>
          <button type="button" onClick={() => changeMonth(formatDateKey(new Date()).slice(0, 7))} disabled={unavailable}>今月</button>
          <button type="button" aria-label="次の月" onClick={() => changeMonth(shiftCalendarMonth(month, 1))} disabled={unavailable}>翌月</button>
        </div>
      </div>
      <dl className={styles.totals}>
        <div className={styles.incomeTotal}><dt>収入合計</dt><dd>{formatYen(totals.income)}</dd></div>
        <div className={styles.expenseTotal}><dt>支出合計</dt><dd>{formatYen(totals.expense)}</dd></div>
        <div><dt>収支差額</dt><dd className={totals.balance < 0 ? styles.negative : undefined}>{formatYen(totals.balance)}</dd></div>
      </dl>
      <div className={styles.listPane}>
        <section className={styles.addPanel} aria-labelledby="expense-add-heading">
          <h2 id="expense-add-heading">明細追加</h2>
          <form aria-labelledby="expense-add-heading" onSubmit={(event) => void add(event)} noValidate>
            <ExpenseFields draft={addition} categories={categoryOptions} disabled={unavailable} noteOptions={noteOptions} compact onChange={(next) => {
              setAddition(draft => ({ ...draft, ...next }));
              setAddError('');
              setMessage('');
            }}>
              <button className={styles.primary} type="submit" disabled={!addition.amount.trim()}>追加</button>
            </ExpenseFields>
          </form>
          {addError && <p className={styles.error} role="alert">{addError}</p>}
          {message && <p className={styles.hint} role="status">{message}</p>}
        </section>
        <section aria-labelledby="expense-list-heading">
          <div className={styles.listHeading}>
            <h2 id="expense-list-heading">今月の明細</h2>
            <div className={styles.filters}>
              <label>一覧のカテゴリ
                <select value={activeFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
                  <option value="">すべて</option>
                  {monthCategories.map(category => <option key={category}>{category}</option>)}
                </select>
              </label>
            </div>
          </div>
          <p className={styles.hint}>{rows.length}件{activeFilter && '・合計は月全体です'}</p>
          {!data.loading && !data.error && rows.length === 0 && <p className={styles.empty}>表示する明細がありません。</p>}
          <ul className={styles.entries}>{rows.map(record => (
            <li key={record.id}>
              <button type="button" className={styles.entryButton} onClick={() => { setEditing(edit(record)); setEditError(''); }} disabled={unavailable} aria-haspopup="dialog">
                <span className={styles.rowTop}>
                  <time dateTime={record.date}>{record.date.slice(5).replace('-', '/')}</time>
                  <span className={record.kind === 'income' ? styles.income : styles.expense}>{record.kind === 'income' ? '収入' : '支出'}</span>
                  <span className={styles.category}>{record.category}</span>
                  <span className={styles.rowNote} title={record.note || undefined}>{record.note}</span>
                  <strong>{formatYen(record.amount)}</strong>
                </span>
              </button>
            </li>
          ))}</ul>
        </section>
      </div>
      <ExpenseGraph totals={totals} byCategory={byCategory} />
      <dialog ref={dialog} className={styles.editor} aria-labelledby="expense-editor-heading" onCancel={(event) => { event.preventDefault(); closeEditor(); }}>
        {editing && (
          <>
            <div className={styles.editorHeading}>
              <h2 id="expense-editor-heading">明細を編集</h2>
              <button type="button" onClick={closeEditor} disabled={data.saving}>閉じる</button>
            </div>
            {storageError}
            {conflict && (
              <div className={styles.conflict} role="alert">
                <p>この明細は、ほかの画面で更新または削除されています。入力は残しています。</p>
                {current && <button type="button" disabled={unavailable} onClick={() => {
                  if (confirmDiscard(editDirty)) { setEditing(edit(current)); setEditError(''); }
                }}>最新版を読み直す</button>}
              </div>
            )}
            <form onSubmit={(event) => void saveEdit(event)} noValidate>
              <ExpenseFields draft={editing.draft} categories={categoryOptions} noteOptions={noteOptions} disabled={unavailable} onChange={(next) => {
                setEditing(state => state ? { ...state, draft: { ...state.draft, ...next } } : state);
                setEditError('');
              }}>
                {editError && <p className={styles.error} role="alert">{editError}</p>}
                <div className={styles.actions}>
                  <button className={styles.primary} type="submit" disabled={!editDirty || conflict}>変更を保存</button>
                  <button type="button" className={styles.delete} disabled={conflict} onClick={() => void remove()}>明細を削除</button>
                </div>
              </ExpenseFields>
            </form>
          </>
        )}
      </dialog>
      <ToolBackup kind="expense" disabled={unavailable || editing !== null} beforeImport={() => confirmDiscard(addDirty)} onBusyChange={setBackupBusy} onImported={async () => {
        await data.reload();
        resetAddition(month);
        setMessage('読み込んだ収支記録を反映しました。');
      }} />
    </section>
  );
}

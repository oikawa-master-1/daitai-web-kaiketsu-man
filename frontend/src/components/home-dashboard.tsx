'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Icon } from '@/components/icons';
import { useRecords } from '@/lib/use-records';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import type { CalendarRecord, MemoRecord } from '@/lib/tool-models';
import { parseYen, type ExpenseRecord } from '@/lib/expense-utils';
import { formatDateKey } from '@/lib/calendar-utils';
import { budgetStatus, recentExpenses, recentMemos, upcomingCalendar, type MonthlyBudgetRecord } from '@/lib/dashboard-utils';
import styles from './home-dashboard.module.css';

const VISIBILITY_KEY = 'web-kaiketsu.home-expense-visible';
const MESSAGES = [
  '今のところ、ゆとりのあるペースです',
  '落ち着いたペースで使えています',
  'おおむね予定どおりのペースです',
  '少しペースを落としてもよさそうです',
  '今月の予算に近づいています',
  '今月の予算を超えています',
];

function LoadState({ loading, error, retry }: { loading: boolean; error: string | null; retry: () => void }) {
  if (error) return <div className={styles.error} role="alert"><p>記録を読み込めませんでした。保存設定を確認してください。</p><button type="button" className={styles.textButton} onClick={retry}>再読み込み</button></div>;
  return loading ? <p className={styles.empty} role="status">記録を読み込んでいます…</p> : null;
}

function dateLabel(value: string) {
  return `${Number(value.slice(5, 7))}月${Number(value.slice(8, 10))}日`;
}
function updateLabel(value: string) {
  return new Date(value).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' });
}

function RecentMemos() {
  const data = useRecords<MemoRecord>('memos');
  const records = recentMemos(data.records);
  return <section className={styles.card} aria-labelledby="home-memos-title">
    <div className={styles.cardHeading}><Icon name="memo" size={23} /><h3 id="home-memos-title">最近のメモ</h3></div>
    <LoadState loading={data.loading} error={data.error} retry={() => void data.reload()} />
    {!data.loading && !data.error && (records.length ? <ul className={styles.records}>{records.map((memo) => <li key={memo.id}><Link href={`/tools/memo/#memo=${encodeURIComponent(memo.id)}`} className={styles.recordLink}><span className={styles.title}>{memo.title.trim() || '無題のメモ'}</span><time dateTime={memo.updatedAt}>{updateLabel(memo.updatedAt)} 更新</time><Icon name="arrow-right" size={16} /></Link></li>)}</ul> : <div className={styles.empty}><p>思いついたことを、ひとまずメモに。</p><Link href="/tools/memo/">最初のメモを作成する</Link></div>)}
    <Link className={styles.footerLink} href="/tools/memo/">メモを開く <Icon name="arrow-right" size={16} /></Link>
  </section>;
}

function UpcomingPlans({ today }: { today: string }) {
  const data = useRecords<CalendarRecord>('calendar');
  const records = today ? upcomingCalendar(data.records, today) : [];
  return <section className={styles.card} aria-labelledby="home-plans-title">
    <div className={styles.cardHeading}><Icon name="calendar" size={23} /><h3 id="home-plans-title">これからの予定</h3></div>
    <LoadState loading={data.loading || !today} error={data.error} retry={() => void data.reload()} />
    {!data.loading && !data.error && today && (records.length ? <ul className={styles.records}>{records.map((record) => <li key={record.id}><Link className={styles.recordLink} href={`/tools/calendar/#date=${record.id}`}><time className={styles.planDate} dateTime={record.id}>{record.id === today ? '今日' : dateLabel(record.id)}</time><span className={styles.title}>{record.title.trim() || '時間の記録'}{record.start && <small>{record.start}〜{record.nextDay ? '翌日 ' : ''}{record.end}</small>}</span><Icon name="arrow-right" size={16} /></Link></li>)}</ul> : <div className={styles.empty}><p>今日以降の予定はありません。</p><Link href="/tools/calendar/">カレンダーに予定を登録する</Link></div>)}
    <Link className={styles.footerLink} href="/tools/calendar/">カレンダーを開く <Icon name="arrow-right" size={16} /></Link>
  </section>;
}

function ExpenseOverview({ today, onDirtyChange }: { today: string; onDirtyChange: (dirty: boolean) => void }) {
  const expenses = useRecords<ExpenseRecord>('expenses');
  const budgets = useRecords<MonthlyBudgetRecord>('expense-settings');
  const budget = budgets.records.find((record) => record.id === 'monthly-budget') ?? null;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [baseline, setBaseline] = useState('');
  const [version, setVersion] = useState('');
  const [validation, setValidation] = useState('');
  const [notice, setNotice] = useState('');
  const dirty = editing && draft !== baseline;
  useUnsavedChanges(dirty);
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false); }, [dirty, onDirtyChange]);
  const currentVersion = JSON.stringify(budget);
  const conflict = editing && currentVersion !== version;
  const loading = expenses.loading || budgets.loading || !today;
  const error = expenses.error || budgets.error;
  const unavailable = loading || Boolean(error) || budgets.saving;
  const status = !loading && !error ? budgetStatus(expenses.records, budget, today) : null;
  const records = recentExpenses(expenses.records);
  const reload = () => { void expenses.reload(); void budgets.reload(); };

  function openEditor() {
    setDraft(budget ? String(budget.amount) : ''); setBaseline(budget ? String(budget.amount) : '');
    setVersion(currentVersion); setEditing(true); setValidation(''); setNotice('');
  }
  function closeEditor() {
    if (dirty && !window.confirm('保存していない予算の変更を破棄しますか？')) return;
    setEditing(false); setValidation('');
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (unavailable || conflict) return;
    try {
      const amount = parseYen(draft);
      if (await budgets.save({ id: 'monthly-budget', amount, updatedAt: new Date().toISOString() })) {
        setEditing(false); setValidation(''); setNotice('月予算をこのブラウザ内に保存しました。');
      }
    } catch (cause) { setValidation(cause instanceof Error ? cause.message : '予算を確認してください。'); }
  }
  async function remove() {
    if (unavailable || conflict || !budget || !window.confirm('月予算の設定を解除しますか？収支記録は残ります。')) return;
    if (await budgets.remove('monthly-budget')) { setEditing(false); setNotice('予算の設定を解除しました。'); }
  }

  return <section className={`${styles.card} ${styles.expenseCard}`} aria-labelledby="home-expense-title">
    <div className={styles.cardHeading}><Icon name="expense" size={23} /><h3 id="home-expense-title">今月のお金のようす</h3></div>
    <LoadState loading={loading} error={error} retry={reload} />
    {status && <>
      <p className={styles.month}>{Number(status.month.slice(5))}月の支出ペース</p>
      <div className={styles.budgetMessage}>
        <p>{status.status === 'no-budget' ? '予算を設定すると、使うペースを確認できます。' : status.status === 'no-expenses' ? '今月の支出はまだ記録されていません。' : MESSAGES[status.level! - 1]}</p>
        {status.status === 'rated' && <div className={styles.level} role="img" aria-label={`支出状況：6段階中${status.level}`} >{MESSAGES.map((_, index) => <span key={index} className={index < status.level! ? styles.filled : ''} />)}</div>}
      </div>
      <p className={styles.hint}>※登録した支出をもとに表示します。金額は表示しません。</p>
    </>}
    {!editing ? <button type="button" className={styles.textButton} disabled={unavailable} onClick={openEditor}>{budget ? '月予算を変更する' : '月予算を設定する'}</button> : <form className={styles.budgetForm} onSubmit={(event) => void save(event)}>
      <p className={styles.hint}>設定中は予算額が表示されます。保存後は金額を隠します。</p>
      <label htmlFor="home-month-budget">月予算（円）</label><input id="home-month-budget" inputMode="numeric" type="text" maxLength={9} value={draft} disabled={unavailable || conflict} onChange={(event) => setDraft(event.target.value)} placeholder="例：50000" />
      <p className={styles.hint}>毎月共通の予算です。ブラウザ内に保存され、支出管理のJSONバックアップに含まれます。</p>
      {conflict && <p className={styles.error} role="alert">別の画面で予算が変更されました。<button type="button" className={styles.textButton} onClick={() => { if (!dirty || window.confirm('入力を破棄して最新の予算を読み込みますか？')) openEditor(); }}>最新の予算を読み直す</button></p>}
      {validation && <p className={styles.error} role="alert">{validation}</p>}
      <div className={styles.actions}><button type="submit" className="button-link" disabled={unavailable || conflict}>予算を保存</button><button type="button" className="button-secondary" disabled={budgets.saving} onClick={closeEditor}>閉じる</button>{budget && <button type="button" className={styles.textButton} disabled={unavailable || conflict} onClick={() => void remove()}>予算を解除</button>}</div>
    </form>}
    {notice && <p className={styles.hint} role="status">{notice}</p>}
    {!loading && !error && <><h4 className={styles.recentHeading}>最近の支出</h4>{records.length ? <ul className={styles.expenseList}>{records.map((record) => <li key={record.id}><time dateTime={record.date}>{dateLabel(record.date)}</time><span>{record.category}</span></li>)}</ul> : <p className={styles.empty}>支出の記録はまだありません。</p>}</>}
    <Link className={styles.footerLink} href="/tools/expense/">支出管理を開く <Icon name="arrow-right" size={16} /></Link>
  </section>;
}

export function HomeDashboard() {
  const [today, setToday] = useState('');
  const [ready, setReady] = useState(false);
  const [showExpenses, setShowExpenses] = useState(false);
  const [preferenceError, setPreferenceError] = useState('');
  const [budgetDirty, setBudgetDirty] = useState(false);
  useEffect(() => {
    const refreshDate = () => setToday(formatDateKey(new Date()));
    refreshDate();
    try { setShowExpenses(window.localStorage.getItem(VISIBILITY_KEY) !== 'false'); }
    catch { setPreferenceError('表示設定を読み込めないため、支出カードを非表示にしています。'); }
    setReady(true);
    const timer = window.setInterval(refreshDate, 60_000);
    window.addEventListener('focus', refreshDate);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refreshDate); };
  }, []);
  function toggleExpenses() {
    if (showExpenses && budgetDirty && !window.confirm('保存していない予算の変更を破棄して、支出カードを非表示にしますか？')) return;
    const next = !showExpenses;
    setShowExpenses(next);
    try { window.localStorage.setItem(VISIBILITY_KEY, String(next)); setPreferenceError(''); }
    catch { setPreferenceError('表示設定を保存できませんでした。この画面では変更を反映しますが、次回は引き継がれません。'); }
  }
  return <section className={styles.root} aria-labelledby="dashboard-title" id="workspace">
    <div className={styles.heading}><div><p className={styles.eyebrow}>このブラウザの記録</p><h2 id="dashboard-title">いつもの作業を続きから。</h2></div></div>
    <p className={styles.description}>最近のメモとこれからの予定を、さっと確認。データはこの端末・ブラウザ内だけに保存されます。</p>
    <div className={styles.grid}><RecentMemos /><UpcomingPlans today={today} />{ready && showExpenses && <ExpenseOverview today={today} onDirtyChange={setBudgetDirty} />}</div>
    <div className={styles.displaySettings}><button type="button" className={styles.textButton} disabled={!ready} aria-expanded={showExpenses} onClick={toggleExpenses}>{showExpenses ? 'トップの支出カードを非表示にする' : 'トップの支出カードを表示する'}</button></div>
    {preferenceError && <p className={styles.error} role="status">{preferenceError}</p>}
  </section>;
}

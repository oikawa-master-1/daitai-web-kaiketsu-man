'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Icon } from '@/components/icons';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import {
  CAREER_STORAGE_KEY, MAX_CAREER_BACKUP_BYTES, emptyCareerSnapshot, parseCareerStorage,
  serializeCareerSnapshot, createCareerBackup, parseCareerBackup, mergeCareerSnapshots,
  removeCareerCompany, removeCareerProject, sortCareerEntries, saveCareerCompanyWithProjects,
  type CareerSnapshot, type CareerCompany, type CareerProject,
} from '@/lib/career-history';
import { CareerFields, createCareerProject, type CareerDraft } from './career-forms';
import styles from './career-history.module.css';

// A browser Back/Forward navigation may unmount the form. Keep only its unsaved
// draft in this tab's memory; saved records still have one localStorage source.
let pendingDraft: { draft: CareerDraft; original: string; raw: string | null } | null = null;

const messageOf = (error: unknown) => error instanceof Error ? error.message : '処理できませんでした。';
const period = (entry: CareerCompany | CareerProject) => `${entry.startMonth.replace('-', '/')} 〜 ${entry.current ? ('companyId' in entry ? '参画中' : '在籍中') : entry.endMonth ? entry.endMonth.replace('-', '/') : '終了年月未登録'}`;
const techGroups = [ ['使用言語', 'languages'], ['フレームワーク', 'frameworks'], ['データベース', 'databases'], ['クラウド・インフラ', 'infrastructure'], ['開発ツール', 'tools'] ] as const;

function Tags({ values }: { values: string[] }) {
  return values.length ? <ul className={styles.tags}>{values.map(value => <li key={value}>{value}</li>)}</ul> : null;
}
function DetailText({ title, value }: { title: string; value: string }) {
  return value ? <section className={styles.detailSection}><h4>{title}</h4><p>{value}</p></section> : null;
}
function downloadJson(value: unknown, name: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  // Keep the URL alive until the browser has started the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CareerHistory() {
  const [snapshot, setSnapshot] = useState<CareerSnapshot>(emptyCareerSnapshot);
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<CareerDraft | null>(null);
  const original = useRef('');
  const lastRaw = useRef<string | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [detailIds, setDetailIds] = useState<Set<string>>(() => new Set());
  const [scrollTarget, setScrollTarget] = useState<'editor' | 'list' | null>(null);
  const editor = useRef<HTMLElement>(null);
  const list = useRef<HTMLElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const dirty = draft !== null && JSON.stringify(draft) !== original.current;
  useUnsavedChanges(dirty, async () => {
    if (!window.confirm('保存していない変更があります。変更を破棄してページを移動しますか？')) return false;
    pendingDraft = null;
    return true;
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CAREER_STORAGE_KEY);
      lastRaw.current = raw;
      if (raw !== null) setSnapshot(parseCareerStorage(raw));
      if (pendingDraft) {
        original.current = pendingDraft.original;
        lastRaw.current = pendingDraft.raw;
        setDraft(pendingDraft.draft);
        setStatus('編集中の内容を復元しました。「保存」で確定してください。');
        if (pendingDraft.raw !== raw) setError('編集中に保存データが変わりました。下書きは保持しています。上書きせず、入力内容を確認してください。');
      }
    } catch (cause) { setInvalid(true); setError(`保存データを読み込めませんでした。元のデータは変更していません。${messageOf(cause)}`); }
    finally { setReady(true); }
  }, []);

  useEffect(() => {
    if (ready) pendingDraft = draft && dirty ? { draft, original: original.current, raw: lastRaw.current } : null;
  }, [draft, dirty, ready]);

  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage || (event.key !== CAREER_STORAGE_KEY && event.key !== null)) return;
      if (dirty) { setError('別のタブで保存データが変更されました。入力は保持しています。JSONで保存済みデータを確認し、このページを開き直してください。'); return; }
      try {
        const raw = window.localStorage.getItem(CAREER_STORAGE_KEY);
        const next = raw === null ? emptyCareerSnapshot() : parseCareerStorage(raw);
        lastRaw.current = raw; setSnapshot(next); setInvalid(false); setDraft(null);
        setStatus('別のタブの変更を反映しました。'); setError('');
      } catch (cause) { setInvalid(true); setError(messageOf(cause)); }
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, [dirty]);

  useLayoutEffect(() => {
    if (!scrollTarget) return;
    const target = scrollTarget === 'editor' ? editor.current : list.current;
    target?.scrollIntoView({ block: 'start', behavior: 'instant' });
    target?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    setScrollTarget(null);
  }, [scrollTarget, draft]);

  function persist(next: CareerSnapshot): boolean {
    try {
      if (invalid) throw new Error('読み込めない保存データの上書きを防止しています。先に元のデータを確認してください。');
      const raw = serializeCareerSnapshot(next);
      if (window.localStorage.getItem(CAREER_STORAGE_KEY) !== lastRaw.current) throw new Error('別のタブでデータが変更されています。上書きせず入力を保持しました。保存済みデータをバックアップして確認してください。');
      window.localStorage.setItem(CAREER_STORAGE_KEY, raw);
      lastRaw.current = raw; setSnapshot(parseCareerStorage(raw)); setError(''); return true;
    } catch (cause) {
      setError(`保存できませんでした。入力内容はこの画面に保持しています。${messageOf(cause)} ブラウザの保存設定・空き容量も確認してください。`); return false;
    }
  }
  function mayLeaveDraft() { return !dirty || window.confirm('保存していない変更があります。変更を破棄して続けますか？'); }
  function start(next: CareerDraft) {
    if (!mayLeaveDraft()) return;
    original.current = JSON.stringify(next); setDraft(next); setError(''); setStatus(''); setScrollTarget('editor');
  }
  function newCompany() {
    const now = new Date().toISOString();
    start({ type: 'company', projects: [], value: { id: crypto.randomUUID(), name: '', employmentType: '', startMonth: '', endMonth: '', current: false, department: '', position: '', business: '', notes: '', createdAt: now, updatedAt: now } });
  }
  function editCompany(company: CareerCompany, addProject = false) {
    start({ type: 'company', value: structuredClone(company), projects: [...structuredClone(snapshot.projects.filter(project => project.companyId === company.id)), ...(addProject ? [createCareerProject(company.id)] : [])] });
  }
  function save(event: FormEvent) {
    event.preventDefault(); if (!draft) return;
    try {
      const now = new Date().toISOString();
      const updated = { ...draft.value, updatedAt: now };
      const next = draft.type === 'company'
        ? saveCareerCompanyWithProjects(snapshot, updated as CareerCompany, draft.projects.map(project => ({ ...project, updatedAt: snapshot.projects.find(saved => saved.id === project.id) && JSON.stringify(snapshot.projects.find(saved => saved.id === project.id)) === JSON.stringify(project) ? project.updatedAt : now })))
        : { ...snapshot, projects: [...snapshot.projects.filter(item => item.id !== updated.id), updated as CareerProject] };
      if (!persist(next)) return;
      setDraft(null); setStatus('このブラウザ内に保存しました。'); setScrollTarget('list');
    } catch (cause) { setError(`保存できませんでした。入力内容は保持しています。${messageOf(cause)}`); }
  }
  function cancel() { if (mayLeaveDraft()) { setDraft(null); setError(''); setStatus('編集をキャンセルしました。'); setScrollTarget('list'); } }
  function deleteCompany(company: CareerCompany) {
    if (!mayLeaveDraft()) return;
    const count = snapshot.projects.filter(project => project.companyId === company.id).length;
    if (!window.confirm(`勤務先「${company.name}」を削除しますか？${count ? `配下の${count}件のプロジェクトは削除せず、独立した案件として残します。` : ''}この操作は元に戻せません。必要なら先にJSONを書き出してください。`)) return;
    if (persist(removeCareerCompany(snapshot, company.id))) { setDraft(null); setStatus('勤務先を削除しました。'); }
  }
  function deleteProject(project: CareerProject) {
    if (!mayLeaveDraft() || !window.confirm(`「${project.name}」を削除しますか？この操作は元に戻せません。必要なら先にJSONを書き出してください。`)) return;
    if (persist(removeCareerProject(snapshot, project.id))) { setDetailIds(current => { const next = new Set(current); next.delete(project.id); return next; }); setDraft(null); setStatus('プロジェクトを削除しました。'); }
  }
  function exportBackup() {
    try { downloadJson(createCareerBackup(snapshot), `web-kaiketsu-career-${new Date().toISOString().slice(0, 10)}.json`); setStatus('保存済みの職務経歴をJSONに書き出しました。編集中の内容は含みません。'); }
    catch (cause) { setError(messageOf(cause)); }
  }
  async function importBackup(file: File) {
    const expectedRaw = lastRaw.current;
    setBusy(true); setError('');
    try {
      if (file.size > MAX_CAREER_BACKUP_BYTES) throw new Error('読み込めるJSONファイルは4MBまでです。');
      const backup = parseCareerBackup(JSON.parse(await file.text()));
      if (lastRaw.current !== expectedRaw || window.localStorage.getItem(CAREER_STORAGE_KEY) !== expectedRaw) throw new Error('読み込み中に別のタブでデータが変更されました。最新の内容を確認して、もう一度読み込んでください。');
      const next = mergeCareerSnapshots(snapshot, backup.data);
      if (!mayLeaveDraft()) return;
      if (!window.confirm(`勤務先${backup.data.companies.length}件・案件${backup.data.projects.length}件を読み込みます。同じIDの記録を更新し、それ以外の既存記録は残します。読み込みますか？`)) return;
      if (persist(next)) { setDraft(null); setStatus('JSONをこのブラウザ内に読み込みました。'); setScrollTarget('list'); }
    } catch (cause) { setError(`読み込めませんでした。既存データと入力内容は変更していません。${messageOf(cause)}`); }
    finally { setBusy(false); if (fileInput.current) fileInput.current.value = ''; }
  }

  const companies = useMemo(() => sortCareerEntries(snapshot.companies, order), [snapshot.companies, order]);
  const projects = useMemo(() => sortCareerEntries(snapshot.projects, order), [snapshot.projects, order]);
  function projectCard(project: CareerProject) {
    const expanded = detailIds.has(project.id);
    return <article className={styles.project} key={project.id}>
      <div className={styles.cardHeading}><div><h3>{project.name}</h3><p className={styles.period}>{period(project)}</p></div>
        <button type="button" aria-expanded={expanded} aria-controls={`career-detail-${project.id}`} onClick={() => setDetailIds(current => { const next = new Set(current); if (next.has(project.id)) next.delete(project.id); else next.add(project.id); return next; })}>{expanded ? '詳細を閉じる' : '詳細を見る'}</button></div>
      {(project.overview || project.responsibilities) && <p className={styles.summary}>{project.overview || project.responsibilities}</p>}
      <Tags values={[...new Set([...project.languages, ...project.frameworks, ...project.databases, ...project.infrastructure, ...project.tools])]} />
      {expanded && <div className={styles.detail} id={`career-detail-${project.id}`}>
        <dl className={styles.facts}><div><dt>勤務先</dt><dd>{snapshot.companies.find(company => company.id === project.companyId)?.name ?? '独立した案件'}</dd></div>{project.role && <div><dt>役割・ポジション</dt><dd>{project.role}</dd></div>}{project.teamSize !== null && <div><dt>チーム人数</dt><dd>{project.teamSize}人</dd></div>}</dl>
        {project.phases.length > 0 && <section className={styles.detailSection}><h4>担当工程</h4><Tags values={project.phases} /></section>}
        {techGroups.map(([label, key]) => project[key].length > 0 && <section className={styles.detailSection} key={key}><h4>{label}</h4><Tags values={project[key]} /></section>)}
        <DetailText title="プロジェクト概要" value={project.overview} /><DetailText title="担当業務" value={project.responsibilities} /><DetailText title="成果・実績" value={project.achievements} /><DetailText title="工夫したこと" value={project.innovations} /><DetailText title="課題・苦労したこと" value={project.challenges} /><DetailText title="学んだこと" value={project.learnings} /><DetailText title="備考" value={project.notes} />
        <div className={styles.actions}><button disabled={busy} onClick={() => start({ type: 'project', value: structuredClone(project) })}>案件を編集</button><button className={styles.delete} disabled={busy} onClick={() => deleteProject(project)}>案件を削除</button></div>
      </div>}
    </article>;
  }

  return <div className={styles.root}>
    <p className={styles.storageNote}><Icon name="info" size={19} />データはこのブラウザ内に保存します。別端末との自動同期はありません。大切な経歴はJSONでバックアップしてください。</p>
    <div className={styles.toolbar} aria-label="職務経歴の操作"><button className={styles.primary} disabled={!ready || invalid || busy} onClick={newCompany}>勤務先を追加</button><span className={styles.count}>{snapshot.companies.length}勤務先・{snapshot.projects.length}案件</span></div>
    {!ready && <p role="status">このブラウザの職務経歴を読み込んでいます…</p>}
    {error && !draft && <p role="alert" className={styles.error}>{error}</p>}
    <p role="status" className={styles.status}>{status}</p>
    {draft && <section ref={editor} className={styles.editor} aria-labelledby="career-editor-heading"><h2 id="career-editor-heading" tabIndex={-1}>{draft.type === 'company' ? '勤務先の登録・編集' : 'プロジェクトの登録・編集'}</h2><p className={styles.hint}>必須項目だけでも保存できます。入力後、「保存」を押してください。</p>
      <form onSubmit={save}><fieldset disabled={busy} className={styles.formBody}><CareerFields key={`${draft.type}:${draft.value.id}`} draft={draft} setDraft={setDraft} companies={companies} />{error && <p role="alert" className={styles.error}>{error}</p>}<div className={styles.actions}><button type="submit" className={styles.primary}>保存</button><button type="button" onClick={cancel}>キャンセル</button><span className={styles.hint}>{dirty ? '未保存の変更があります' : ''}</span></div></fieldset></form>
    </section>}
    <section ref={list} className={styles.timeline} aria-labelledby="career-list-heading"><div className={styles.listHeading}><h2 id="career-list-heading" tabIndex={-1}>職務経歴の一覧</h2><label>開始年月の順序<select value={order} onChange={e => setOrder(e.target.value as 'asc' | 'desc')}><option value="desc">新しい順</option><option value="asc">古い順</option></select></label></div>
      {ready && !companies.length && !projects.length && <div className={styles.empty}><Icon name="briefcase" size={36} /><h3>これまでの経験を、少しずつ整理しましょう。</h3><p>まずは「勤務先を追加」から会社や屋号を登録し、その勤務先の「案件を追加」から担当した案件を登録してください。1つの勤務先に複数の案件をまとめられます。</p></div>}
      {companies.map(company => <article className={styles.company} key={company.id}><header className={styles.cardHeading}><div><h3><Icon name="briefcase" size={21} />{company.name}</h3><p className={styles.period}>{period(company)}{company.employmentType ? ` ／ ${company.employmentType}` : ''}</p></div><div className={styles.actions}><button disabled={busy} onClick={() => editCompany(company, true)}>＋ 案件を追加</button><button disabled={busy} onClick={() => editCompany(company)}>勤務先を編集</button></div></header>
        {(company.department || company.position) && <p>{[company.department, company.position].filter(Boolean).join(' ／ ')}</p>}
        {(company.business || company.notes) && <details className={styles.companyDetails}><summary>勤務先の詳細</summary><DetailText title="事業内容" value={company.business} /><DetailText title="備考" value={company.notes} /></details>}
        <div className={styles.projects}>{projects.filter(project => project.companyId === company.id).map(projectCard)}{!projects.some(project => project.companyId === company.id) && <p className={styles.hint}>案件はまだありません。「案件を追加」から登録できます。</p>}</div>
        <button className={styles.delete} disabled={busy} onClick={() => deleteCompany(company)}>勤務先を削除</button>
      </article>)}
      {projects.some(project => !project.companyId) && <section className={styles.independent} aria-label="独立した案件"><h3>独立した案件</h3>{projects.filter(project => !project.companyId).map(projectCard)}</section>}
    </section>
    <section className={styles.backup} aria-labelledby="career-backup-heading"><h2 id="career-backup-heading">バックアップ・JSONの読み込み</h2><p>保存済みの職務経歴が対象です。案件名や業務内容などを含むため、ファイルの保管・共有にはご注意ください。</p><div className={styles.actions}><button disabled={!ready || invalid || busy} onClick={exportBackup}>JSONを書き出す</button><button disabled={!ready || invalid || busy} onClick={() => fileInput.current?.click()}>JSONを読み込む</button></div><input ref={fileInput} type="file" accept=".json,application/json" className="sr-only" aria-label="職務経歴のバックアップJSONを選択" disabled={!ready || invalid || busy} onChange={e => { const file = e.target.files?.[0]; if (file) void importBackup(file); }} /><p className={styles.hint}>スキーマバージョン1に対応。同じIDは更新し、その他の既存記録は残します。復元前の書き出しをおすすめします。</p></section>

  </div>;
}

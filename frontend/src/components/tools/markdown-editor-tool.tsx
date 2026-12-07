'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import { Icon } from '@/components/icons';
import { markdownFitHeight } from '@/lib/markdown-editing';
import { OperationNotice } from './operation-notice';
import { MarkdownBackupConfirm } from './markdown-backup-confirm';
import { MemoGroupSettings } from './memo-group-settings';
import { validateMemoGroupName } from '@/lib/memo-utils';
import { useMarkdownWorkspace } from '@/lib/use-markdown-workspace';
import { createMarkdownBackup, parseMarkdownBackup, mergeMarkdownSnapshots, removeMarkdownGroup, moveMarkdownGroup, moveMarkdownDocument, searchMarkdownDocuments, markdownFilename, importMarkdownFiles, type MarkdownSnapshot, type MarkdownGroup } from '@/lib/markdown-documents';
import memo from './memo-tool.module.css';
import styles from './markdown-editor-tool.module.css';

const MarkdownEditorPane = dynamic(() => import('./markdown-editor-pane').then(module => module.MarkdownEditorPane), { loading: () => <p>エディタを準備しています…</p> });
const newId = () => crypto.randomUUID();
const orderBy = <T extends { order: number; id: string }>(items: T[]) => [...items].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
const nextOrder = (items: { order: number }[]) => Math.max(-1, ...items.map(item => item.order)) + 1;
function download(content: string, filename: string, type = 'text/markdown;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function MarkdownEditorTool() {
  const workspace = useMarkdownWorkspace();
  const { snapshot, draft, ready } = workspace;
  const [query, setQuery] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupColor, setGroupColor] = useState('#4778b5');
  const [settings, setSettings] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<MarkdownSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState('');
  const [noticeRevision, setNoticeRevision] = useState(0);
  const [error, setError] = useState('');
  const [importGroup, setImportGroup] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const [fitted, setFitted] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const normalHeight = useRef(0);
  const files = useRef<HTMLInputElement>(null);
  const backup = useRef<HTMLInputElement>(null);
  const groups = useMemo(() => orderBy(snapshot.groups), [snapshot.groups]);
  const matches = useMemo(() => new Set(searchMarkdownDocuments(snapshot, query).map(doc => doc.id)), [snapshot, query]);
  const sections = [{ id: '', name: '未分類', color: '#8293a6' }, ...groups].map(group => ({ ...group, docs: orderBy(snapshot.documents.filter(doc => (doc.groupId ?? '') === group.id)) }));
  const unavailable = !ready || busy || workspace.conflict;
  useEffect(() => { if (importGroup && !groups.some(group => group.id === importGroup)) setImportGroup(''); }, [groups, importGroup]);
  useEffect(() => { if (workspace.saveNotice) setMessage(workspace.saveNotice.text); }, [workspace.saveNotice]);
  const currentGroup = settings ? snapshot.groups.find(group => group.id === settings) ?? null : null;
  function toggleFit() {
    if (!fitted && frameRef.current) normalHeight.current = frameRef.current.getBoundingClientRect().height;
    setFitted(current => !current);
  }
  useLayoutEffect(() => {
    if (!fitted) return;
    const frame = frameRef.current;
    if (!frame) return;
    let scheduled = 0;
    const resize = () => {
      const mobile = window.matchMedia('(max-width: 700px)').matches;
      if (mobile) { setFitted(false); return; }
      const header = document.querySelector<HTMLElement>('.site-header')?.getBoundingClientRect().height ?? 0;
      const viewport = window.visualViewport;
      const top = (viewport?.offsetTop ?? 0) + header + 8;
      const available = (viewport?.height ?? window.innerHeight) - header - 16;
      frame.style.setProperty('--markdown-fit-height', `${markdownFitHeight({ normalHeight: normalHeight.current, viewportHeight: viewport?.height ?? window.innerHeight, headerHeight: header })}px`);
      const bounds = frame.getBoundingClientRect();
      if (bounds.top < top || bounds.bottom > top + available) {
        window.scrollTo({ top: window.scrollY + bounds.top - top, behavior: 'instant' });
      }
    };
    const schedule = () => { window.cancelAnimationFrame(scheduled); scheduled = window.requestAnimationFrame(resize); };
    resize();
    window.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(scheduled);
      window.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('resize', schedule);
      frame.style.removeProperty('--markdown-fit-height');
    };
  }, [fitted]);
  async function run(operation: () => Promise<boolean>) {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setMessage(''); setError('');
    try { return await operation(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : '操作を完了できませんでした。入力内容は保持しています。'); return false; }
    finally { lock.current = false; setBusy(false); setNoticeRevision(current => current + 1); }
  }
  async function createDocument(groupId = draft?.groupId ?? null) {
    return run(async () => {
      const id = newId(); const now = new Date().toISOString();
      const saved = await workspace.mutate(current => ({ ...current, documents: [...current.documents, { id, title: '無題の文書', body: '', groupId, createdAt: now, updatedAt: now, order: nextOrder(current.documents.filter(doc => doc.groupId === groupId)) }] }), id);
      if (saved) { setQuery(''); setMessage('新しい文書を作成しました。変更は自動保存します。'); }
      return saved;
    });
  }
  async function addGroup(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      const name = validateMemoGroupName(groupName, snapshot.groups);
      const saved = await workspace.mutate(current => ({ ...current, groups: [...current.groups, { id: newId(), name, color: groupColor, order: nextOrder(current.groups) }] }));
      if (saved) { setGroupName(''); setMessage('グループを追加しました。'); }
      return saved;
    });
  }
  async function saveGroup(group: MarkdownGroup) {
    return run(async () => {
      const name = validateMemoGroupName(group.name, snapshot.groups, group.id);
      const saved = await workspace.mutate(current => ({ ...current, groups: current.groups.map(item => item.id === group.id ? { ...group, name } : item) }));
      if (saved) setMessage('グループ設定を保存しました。');
      return saved;
    });
  }
  async function deleteGroup() {
    if (!currentGroup || !window.confirm(`グループ「${currentGroup.name}」を削除しますか？文書は削除せず、未分類に移します。`)) return false;
    return run(async () => { const saved = await workspace.mutate(current => removeMarkdownGroup(current, currentGroup.id)); if (saved) setMessage('グループを削除しました。文書は未分類に残しています。'); return saved; });
  }
  async function duplicate() {
    if (!draft) return;
    await run(async () => {
      const id = newId();
      return workspace.mutate(current => {
        const source = current.documents.find(doc => doc.id === draft.id);
        if (!source) throw new Error('複製する文書が見つかりません。');
        const now = new Date().toISOString();
        return { ...current, documents: [...current.documents, { ...source, id, title: `${source.title.slice(0, 114)}（コピー）`, createdAt: now, updatedAt: now, order: nextOrder(current.documents.filter(doc => doc.groupId === source.groupId)) }] };
      }, id);
    });
  }
  async function deleteDocument() {
    if (!draft || !window.confirm(`文書「${draft.title || '無題の文書'}」を削除しますか？必要なら先にMDを書き出してください。`)) return;
    await run(async () => { const saved = await workspace.mutate(current => ({ ...current, documents: current.documents.filter(doc => doc.id !== draft.id) }), null); if (saved) setMessage('文書を削除しました。'); return saved; });
  }
  async function readMarkdown(selected: FileList | null) {
    if (!selected?.length) return;
    await run(async () => {
      if (selected.length > 100) throw new Error('一度に読み込めるMarkdownファイルは100件までです。');
      const loaded = await Promise.all(Array.from(selected).map(async file => {
        if (file.size > 1_000_000) throw new Error('Markdownファイルは1件1MBまでです。');
        return { name: file.name, body: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer()) };
      }));
      const saved = await workspace.mutate(current => importMarkdownFiles(current, loaded, importGroup || null));
      if (saved) setMessage(`${loaded.length}件のMarkdown文書を追加しました。同名の文書も上書きしていません。`);
      return saved;
    });
    if (files.current) files.current.value = '';
  }
  async function readBackup(file?: File) {
    if (!file) return;
    await run(async () => {
      if (file.size > 25_000_000) throw new Error('JSONファイルは25MBまでです。');
      const incoming = parseMarkdownBackup(JSON.parse(await file.text()));
      setPendingBackup(incoming.data); return true;
    });
    if (backup.current) backup.current.value = '';
  }
  return <section className={`${memo.tool} ${styles.tool}`} data-list-open={listOpen} aria-label="マークダウンエディタの作業エリア">
    <p className={memo.storageNote}>文書はこのブラウザのIndexedDBに自動保存します。メモとは別の保存領域です。大切な文書はMDやJSONでバックアップしてください。</p>
    <button className={`button-secondary ${styles.mobileToggle}`} type="button" aria-expanded={listOpen} aria-controls="markdown-document-list" onClick={() => setListOpen(!listOpen)}>{listOpen ? '文書一覧を閉じる' : '文書一覧を開く'}</button>
    {(error || workspace.error || workspace.viewError) && <div className={memo.error} role="alert">{error || workspace.error || workspace.viewError}{workspace.error && <div className={memo.actions}><button type="button" className="button-secondary" disabled={busy} onClick={() => { if (!workspace.dirty || window.confirm('未保存の入力を破棄して、保存済みの文書を読み直しますか？必要なら先にMDを書き出してください。')) void workspace.reload(); }}>保存済みデータを読み直す</button></div>}</div>}
    {!ready && !workspace.error && <p role="status">文書を読み込んでいます…</p>}
    <OperationNotice message={error || workspace.error ? '' : message} revision={noticeRevision + (workspace.saveNotice?.sequence ?? 0)} />
    <div ref={frameRef} className={`${styles.workspaceFrame} ${fitted ? styles.fitted : ''}`} data-markdown-fit={fitted}>
      <div className={styles.workspaceToolbar}><button type="button" className={`button-secondary ${styles.fitButton}`} aria-pressed={fitted} aria-controls="markdown-workspace" onClick={toggleFit}><Icon name={fitted ? 'shrink' : 'expand'} size={16} />{fitted ? '通常表示に戻す' : '画面にフィット'}</button></div>
    <div id="markdown-workspace" className={styles.workspace}>
      <aside id="markdown-document-list" className={`${memo.listPane} ${styles.sidebar}`} aria-label="Markdown文書一覧とグループ">
        <div className={memo.listHeader}><h2>文書一覧</h2></div>
        <button type="button" className={`button-link ${memo.newMemo}`} disabled={unavailable} onClick={() => void createDocument()}>新しい文書</button>
        <label className={styles.search}>文書を検索<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="タイトル・本文" /></label>
        <div className={memo.listScroll}>
          <details className={memo.groupManager}><summary>グループを管理</summary>
            <form onSubmit={event => void addGroup(event)} className={memo.addGroup}><label htmlFor="markdown-group-name">新しいグループ名</label><input id="markdown-group-name" maxLength={40} value={groupName} disabled={unavailable} onChange={event => setGroupName(event.target.value)} placeholder="例：仕事、アイデア" /><div className={memo.groupCreateActions}><label className={memo.colorLabel}>色<input type="color" aria-label="新しいグループの色" value={groupColor} onChange={event => setGroupColor(event.target.value)} /></label><button type="submit" className="button-secondary" disabled={unavailable || !groupName.trim()}>グループを追加</button></div></form>
            <ul className={memo.managedGroups}>{groups.map((group, index) => <li key={group.id}><span className={memo.managedGroupName}>{group.name}</span><div className={memo.groupOrderActions}><button type="button" disabled={unavailable || index === 0} aria-label={`${group.name}を上に移動`} onClick={() => void run(() => workspace.mutate(current => moveMarkdownGroup(current, group.id, -1)))}>↑</button><button type="button" disabled={unavailable || index === groups.length - 1} aria-label={`${group.name}を下に移動`} onClick={() => void run(() => workspace.mutate(current => moveMarkdownGroup(current, group.id, 1)))}>↓</button></div></li>)}</ul>
          </details>
          <p className={memo.resultCount}>{query ? `${matches.size}件の検索結果` : `${snapshot.documents.length}件の文書`}</p>
          {sections.map(section => {
            const collapsed = !query && workspace.view.collapsed.includes(section.id);
            const visible = section.docs.filter(doc => matches.has(doc.id));
            return <section className={memo.treeGroup} key={section.id} aria-label={`${section.name}の文書`}><div className={memo.treeHeading}><h3 className={memo.treeTitle}><span className={memo.colorDot} style={{ backgroundColor: section.color }} /><button type="button" className={styles.groupToggle} aria-expanded={!collapsed} aria-controls={`md-group-${section.id || 'none'}`} onClick={() => workspace.setView(view => ({ ...view, collapsed: view.collapsed.includes(section.id) ? view.collapsed.filter(id => id !== section.id) : [...view.collapsed, section.id] }))}>{collapsed ? '▸' : '▾'} {section.name}</button><span>{section.docs.length}</span></h3><button type="button" className={memo.settingsButton} aria-label={`${section.name}のグループ設定を開く`} aria-haspopup="dialog" disabled={unavailable} onClick={() => setSettings(section.id)}>⋯</button></div><div id={`md-group-${section.id || 'none'}`} hidden={collapsed}><ul className={memo.memoList}>{visible.map(doc => { const index = section.docs.findIndex(item => item.id === doc.id); return <li key={doc.id} className={memo.memoRow}><button type="button" className={`${memo.memoTitle} ${draft?.id === doc.id ? memo.selectedMemo : ''}`} aria-current={draft?.id === doc.id ? 'true' : undefined} disabled={unavailable} onClick={() => void run(() => workspace.select(doc.id))}><span>{doc.title || '無題の文書'}</span></button><div className={memo.memoOrderActions}><button type="button" disabled={unavailable || index === 0} aria-label={`文書「${doc.title}」を上に移動`} onClick={() => void run(() => workspace.mutate(current => moveMarkdownDocument(current, doc.id, -1)))}>↑</button><button type="button" disabled={unavailable || index === section.docs.length - 1} aria-label={`文書「${doc.title}」を下に移動`} onClick={() => void run(() => workspace.mutate(current => moveMarkdownDocument(current, doc.id, 1)))}>↓</button></div></li>; })}</ul>{!visible.length && <p className={memo.emptyList}>文書はありません</p>}</div></section>;
          })}
        </div>
      </aside>
      <div className={styles.editor}>
        {draft ? <><fieldset disabled={busy} className={styles.editorFields}><div className={styles.meta}><label>文書タイトル<input maxLength={120} onCompositionStart={() => workspace.setComposing(true)} onCompositionEnd={() => workspace.setComposing(false)} value={draft.title} onChange={event => workspace.update({ title: event.target.value })} /></label><label>グループ<select value={draft.groupId ?? ''} onChange={event => workspace.update({ groupId: event.target.value || null, order: nextOrder(snapshot.documents.filter(doc => doc.groupId === (event.target.value || null))) })}><option value="">未分類</option>{groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label></div>
        <MarkdownEditorPane key={draft.id} onCompositionChange={workspace.setComposing} value={draft.body} onChange={body => workspace.update({ body })} mode={workspace.view.mode} onModeChange={mode => workspace.setView(view => ({ ...view, mode }))} ratio={workspace.view.ratio} onRatioChange={ratio => workspace.setView(view => ({ ...view, ratio }))} />
        </fieldset><div className={styles.editorFooter}><div className={memo.actions}><button type="button" className="button-secondary" disabled={unavailable || workspace.conflict} onClick={() => void run(async () => { const saved = await workspace.flush(); if (saved) setMessage('文書を保存しました。'); return saved; })}>保存</button><button type="button" className="button-secondary" onClick={() => download(draft.body, markdownFilename(draft.title))}>MDを書き出す</button><button type="button" className="button-secondary" disabled={unavailable} onClick={() => void duplicate()}>文書を複製</button><button type="button" className={memo.deleteButton} disabled={unavailable} onClick={() => void deleteDocument()}>文書を削除</button></div><p role="status">{Array.from(draft.body).length.toLocaleString()}文字 ／ {draft.body.split(/\r\n|\r|\n/).length.toLocaleString()}行 ／ {workspace.error ? '保存エラー' : workspace.saving ? '保存中…' : workspace.dirty ? '未保存' : '保存済み'}<br />最終保存：{new Date(draft.updatedAt).toLocaleString('ja-JP')}</p></div></> : <div className={memo.emptyEditor}><h2>Markdownで文書を作成しましょう</h2><p>一覧から文書を選ぶか、「新しい文書」を押してください。</p><p>変更は入力が止まってから約0.8秒後に自動保存します。</p></div>}
      </div>
    </div>
    </div>
    <section className={styles.backup}><h2>ファイルの読み込み・バックアップ</h2><p>Markdownは新しい文書として追加します。同名でも既存文書を上書きしません。</p><label>インポート先グループ<select value={importGroup} onChange={event => setImportGroup(event.target.value)}><option value="">未分類</option>{groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label><div className={memo.actions}><button type="button" className="button-secondary" disabled={unavailable} onClick={() => files.current?.click()}>MDを読み込む（複数可）</button><button type="button" className="button-secondary" disabled={unavailable} onClick={() => void run(async () => { if (!(await workspace.flush())) return false; download(JSON.stringify(createMarkdownBackup(workspace.getSnapshot()), null, 2), 'markdown-backup.json', 'application/json'); setMessage('文書とグループをJSONに書き出しました。'); return true; })}>JSONを書き出す</button><button type="button" className="button-secondary" disabled={unavailable} onClick={() => backup.current?.click()}>JSONを読み込む</button></div><input ref={files} type="file" accept=".md,.markdown" multiple hidden onChange={event => void readMarkdown(event.target.files)} /><input ref={backup} type="file" accept=".json,application/json" hidden onChange={event => void readBackup(event.target.files?.[0])} /><p>別端末との自動同期はありません。サイトデータを消すと保存済みの文書も消えます。</p></section>
    {pendingBackup && <MarkdownBackupConfirm groups={pendingBackup.groups.length} documents={pendingBackup.documents.length} busy={busy} error={error || workspace.error} onClose={() => setPendingBackup(null)} onConfirm={() => void run(async () => { const saved = await workspace.mutate(current => mergeMarkdownSnapshots(current, pendingBackup)); if (saved) { setMessage('Markdown文書のバックアップを読み込みました。'); setPendingBackup(null); } return saved; })} />}
    {settings !== null && <MemoGroupSettings itemName="文書" key={settings} group={currentGroup} groups={snapshot.groups} busy={busy} storageError={workspace.error || null} onSave={saveGroup} onDelete={deleteGroup} onCreate={() => void createDocument(null)} onClose={() => setSettings(null)} />}
  </section>;
}

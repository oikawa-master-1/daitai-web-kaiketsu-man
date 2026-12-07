'use client';

import { OperationNotice } from './operation-notice';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRecords } from '@/lib/use-records';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import { getNextMemoOrder, moveMemo as reorderMemos, sortMemos, validateMemoGroupName, getMemoDraftError, canAutosaveMemo } from '@/lib/memo-utils';
import { reorderMemoRecords, storageMessage } from '@/lib/browser-storage';
import type { GroupRecord, MemoRecord } from '@/lib/tool-models';
import { ToolBackup } from '@/components/tools/tool-backup';
import { Icon } from '@/components/icons';
import { MemoGroupSettings } from './memo-group-settings';
import styles from './memo-tool.module.css';

const TITLE_LIMIT = 120;
const BODY_LIMIT = 100_000;
const GROUP_NAME_LIMIT = 40;
const AUTOSAVE_INTERVAL_MS = 10 * 60 * 1000;
type EditorState = { record: MemoRecord; clean: string; isNew: boolean };

function fingerprint(record: MemoRecord) {
  return JSON.stringify([record.title, record.body, record.groupId]);
}
function editorFor(record: MemoRecord): EditorState {
  return { record: { ...record }, clean: fingerprint(record), isNew: false };
}
function newId(prefix: string) {
  return `${prefix}-${typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
}
function formatTime(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '日時不明';
}

export function MemoTool() {
  const memos = useRecords<MemoRecord>('memos');
  const groups = useRecords<GroupRecord>('memo-groups');
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [settings, setSettings] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupColor, setGroupColor] = useState('#4778b5');
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const [operating, setOperating] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [fitWorkspace, setFitWorkspace] = useState(false);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const editorPaneRef = useRef<HTMLDivElement>(null);
  const operationLock = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const openedFromHome = useRef(false);
  const autosave = useRef<() => void>(() => {});
  const pendingSave = useRef<Promise<boolean> | null>(null);
  const dirty = editor !== null && fingerprint(editor.record) !== editor.clean;
  useUnsavedChanges(dirty, async () => pendingSave.current ?? saveMemo());

  const loading = memos.loading || groups.loading;
  const storageError = memos.error || groups.error;
  const busy = operating || memos.saving || groups.saving || backupBusy;
  const unavailable = loading || Boolean(storageError);
  const sortedGroups = useMemo(() => [...groups.records].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'ja') || a.id.localeCompare(b.id)), [groups.records]);
  const groupIds = useMemo(() => new Set(groups.records.map((group) => group.id)), [groups.records]);
  const effectiveGroup = (id: string | null) => id && groupIds.has(id) ? id : '';
  const currentStored = editor && !editor.isNew ? memos.records.find((memo) => memo.id === editor.record.id) : undefined;
  const conflict = Boolean(editor && !editor.isNew && !loading && !storageError && (!currentStored || (dirty && (currentStored.updatedAt !== editor.record.updatedAt || fingerprint(currentStored) !== editor.clean))));
  const selectedGroupId = editor ? effectiveGroup(editor.record.groupId) : '';
  const sections = useMemo(() => {
    const definitions: { group: GroupRecord | null; id: string; name: string; color: string }[] = [
      { group: null, id: '', name: '未分類', color: '#8293a6' },
      ...sortedGroups.map(group => ({ group, id: group.id, name: group.name, color: group.color })),
    ];
    return definitions.map(section => ({ ...section, records: sortMemos(memos.records.filter(memo => (memo.groupId && groupIds.has(memo.groupId) ? memo.groupId : '') === section.id)) }));
  }, [memos.records, sortedGroups, groupIds]);
  const settingsGroup = settings ? groups.records.find(group => group.id === settings) ?? null : null;
  const status = busy ? '処理しています…' : notice || (dirty ? '編集中の変更はまだ保存されていません。' : '');

  function toggleWorkspaceFit() {
    const workspace = workspaceRef.current;
    if (!fitWorkspace && workspace) {
      workspace.style.setProperty('--memo-normal-height', `${workspace.getBoundingClientRect().height}px`);
    }
    setFitWorkspace(!fitWorkspace);
    if (fitWorkspace) return;
    const mobile = window.matchMedia('(max-width: 700px)').matches;
    const target = mobile && editor ? editorPaneRef.current : workspaceRef.current;
    if (!target) return;
    window.requestAnimationFrame(() => {
      revealWorkspace(target);
      if (target === editorPaneRef.current) target.focus({ preventScroll: true });
    });
  }

  function revealWorkspace(target: HTMLElement) {
    const top = Number.parseFloat(window.getComputedStyle(target).getPropertyValue('--header-height')) + 8;
    const bounds = target.getBoundingClientRect();
    if (bounds.top >= top && bounds.bottom <= window.innerHeight - 8) return;
    window.scrollTo({ top: bounds.top + window.scrollY - top, behavior: 'instant' });
  }

  useEffect(() => {
    if (!fitWorkspace) return;
    let frame = 0;
    const onResize = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const workspace = workspaceRef.current;
        if (!workspace || window.matchMedia('(max-width: 700px)').matches) return;
        const { top } = workspace.getBoundingClientRect();
        if (top >= 0 && top < window.innerHeight) revealWorkspace(workspace);
      });
    };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); window.cancelAnimationFrame(frame); };
  }, [fitWorkspace]);

  useEffect(() => {
    if (settings && !loading && !groups.records.some(group => group.id === settings)) setSettings(null);
  }, [settings, loading, groups.records]);
  useEffect(() => {
    if (!editor || editor.isNew || dirty || loading || busy || storageError) return;
    const current = memos.records.find((memo) => memo.id === editor.record.id);
    if (current && (current.updatedAt !== editor.record.updatedAt || fingerprint(current) !== editor.clean || current.order !== editor.record.order)) setEditor(editorFor(current));
  }, [memos.records, editor, dirty, loading, busy, storageError]);
  useEffect(() => {
    if (loading || storageError || openedFromHome.current) return;
    openedFromHome.current = true;
    const id = new URLSearchParams(window.location.hash.slice(1)).get('memo');
    if (!id) return;
    const record = memos.records.find((item) => item.id === id);
    if (record) setEditor(editorFor(record));
    else setNotice('指定されたメモは見つかりませんでした。削除済みの場合は一覧から選んでください。');
  }, [loading, storageError, memos.records]);

  // Keep one periodic timer; typing must not postpone the next save.
  useEffect(() => { autosave.current = () => saveMemo(true); });
  useEffect(() => {
    const timer = window.setInterval(() => autosave.current(), AUTOSAVE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  function confirmDiscard() {
    return !dirty || window.confirm('保存していない変更があります。変更を破棄して続けますか？');
  }
  async function run(operation: () => Promise<boolean>): Promise<boolean> {
    if (operationLock.current || memos.saving || groups.saving || backupBusy) return false;
    operationLock.current = true;
    setOperating(true); setNotice(''); setFormError('');
    try { return await operation(); }
    catch (cause) { setFormError(cause instanceof Error ? cause.message : '操作を完了できませんでした。入力内容を控え、再試行してください。'); return false; }
    finally { operationLock.current = false; setOperating(false); }
  }
  function createMemo(groupId = selectedGroupId) {
    if (busy || unavailable || !confirmDiscard()) return;
    const now = new Date().toISOString();
    const record: MemoRecord = { id: newId('memo'), title: '', body: '', groupId: effectiveGroup(groupId) || null, createdAt: now, updatedAt: now };
    setEditor({ record, clean: fingerprint(record), isNew: true });
    setNotice(''); setFormError('');
    window.requestAnimationFrame(() => titleRef.current?.focus());
  }
  function selectMemo(record: MemoRecord) {
    if (busy || unavailable || editor?.record.id === record.id || !confirmDiscard()) return;
    setEditor(editorFor(record)); setNotice(''); setFormError('');
  }
  function updateDraft(next: Partial<Pick<MemoRecord, 'title' | 'body' | 'groupId'>>) {
    setEditor((current) => current ? { ...current, record: { ...current.record, ...next } } : null);
    setNotice(''); setFormError('');
  }
  async function saveMemo(automatic = false): Promise<boolean> {
    if (automatic && !canAutosaveMemo({ draft: editor?.record ?? null, dirty, busy: busy || settings !== null, unavailable, conflict })) return false;
    if (!editor || busy || unavailable || conflict || !dirty) return false;
    const error = getMemoDraftError(editor.record);
    if (error) { if (!automatic) setFormError(error); return false; }
    const saving = run(async () => {
      const destination = memos.records.filter(memo => memo.id !== editor.record.id && effectiveGroup(memo.groupId) === selectedGroupId);
      const changedBucket = editor.isNew || !currentStored || effectiveGroup(currentStored.groupId) !== selectedGroupId;
      // A reorder in another tab must not be overwritten by an older editor copy.
      const order = changedBucket ? getNextMemoOrder(destination) : currentStored.order;
      const { order: draftOrder, ...content } = editor.record;
      const record: MemoRecord = { ...content, groupId: selectedGroupId || null, updatedAt: new Date().toISOString(), ...(order === undefined ? {} : { order }) };
      if (!await memos.save(record)) return false;
      setEditor(editorFor(record)); setNotice(automatic ? 'このブラウザにメモを自動保存しました。' : 'このブラウザにメモを保存しました。'); return true;
    });
    pendingSave.current = saving;
    try { return await saving; }
    finally { if (pendingSave.current === saving) pendingSave.current = null; }
  }
  function deleteMemo() {
    if (!editor || busy || unavailable || conflict) return;
    if (editor.isNew) {
      if (confirmDiscard()) { setEditor(null); setNotice('下書きを破棄しました。'); setFormError(''); }
      return;
    }
    const message = dirty ? '保存していない変更も破棄し、このメモを削除します。元に戻せません。よろしいですか？' : 'このメモを削除します。元に戻せません。よろしいですか？';
    if (!window.confirm(message)) return;
    const id = editor.record.id;
    void run(async () => { if (!await memos.remove(id)) return false; setEditor(null); setNotice('メモを削除しました。'); return true; });
  }
  function discardChanges() {
    if (busy || unavailable || !confirmDiscard()) return;
    setEditor(currentStored ? editorFor(currentStored) : null); setFormError(''); setNotice(currentStored ? '保存済みの最新内容を表示しました。' : '保存済みのメモが見つからないため、編集中の表示を閉じました。');
  }
  function copyDraft() {
    if (!editor || busy || unavailable) return;
    const now = new Date().toISOString();
    const blank: MemoRecord = { id: newId('memo'), title: '', body: '', groupId: null, createdAt: now, updatedAt: now };
    const { order, ...content } = editor.record;
    setEditor({ record: { ...content, id: blank.id, createdAt: now, updatedAt: now, groupId: selectedGroupId || null }, clean: fingerprint(blank), isNew: true });
    setNotice('編集中の内容を新しいメモにしました。保存すると追加されます。');
  }
  function addGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || unavailable) return;
    let name: string;
    try { name = validateMemoGroupName(groupName, groups.records); }
    catch (cause) { setFormError(cause instanceof Error ? cause.message : 'グループ名を確認してください。'); return; }
    const order = Math.max(-1, ...groups.records.map((group) => group.order)) + 1;
    if (!Number.isSafeInteger(order)) { setFormError('グループの並び順を確認できません。並び替えを行ってから再試行してください。'); return; }
    const record: GroupRecord = { id: newId('group'), name, color: groupColor, order };
    void run(async () => { if (!await groups.save(record)) return false; setGroupName(''); setNotice(`「${name}」を追加しました。`); return true; });
  }
  function moveGroup(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (busy || unavailable || target < 0 || target >= sortedGroups.length) return;
    const next = [...sortedGroups];
    [next[index], next[target]] = [next[target], next[index]];
    void run(async () => { if (!await groups.saveMany(next.map((group, order) => ({ ...group, order })))) return false; setNotice('グループの並び順を保存しました。'); return true; });
  }
  function moveWithinGroup(bucket: MemoRecord[], id: string, direction: -1 | 1) {
    if (busy || unavailable) return;
    void run(async () => {
      // Patch only order in one transaction; never write a stale body snapshot.
      const updates = reorderMemos(bucket, id, direction).map(record => ({ id: record.id, order: record.order! }));
      try { await reorderMemoRecords(updates); }
      catch (cause) { throw new Error(storageMessage(cause)); }
      await memos.reload();
      setNotice('メモの並び順を保存しました。'); return true;
    });
  }
  async function saveGroup(group: GroupRecord): Promise<boolean> {
    if (busy || unavailable) return false;
    const current = groups.records.find(item => item.id === group.id);
    if (!current) { setFormError('このグループは削除されています。'); return false; }
    return run(async () => { if (!await groups.save({ ...group, order: current.order })) return false; setNotice('グループ設定を保存しました。'); return true; });
  }
  async function deleteGroup(group: GroupRecord): Promise<boolean> {
    if (busy || unavailable) return false;
    const message = `${dirty ? '保存していないメモの変更は破棄されます。\n' : ''}グループ「${group.name}」を削除します。メモ自体は削除せず、未分類として表示します。よろしいですか？`;
    if (!window.confirm(message)) return false;
    return run(async () => { if (!await groups.remove(group.id)) return false; setEditor(null); setNotice('グループを削除しました。メモは残っています。'); return true; });
  }
  async function afterImport() {
    await Promise.all([memos.reload(), groups.reload()]);
    setEditor(null); setSettings(null); setNotice(''); setFormError('');
  }

  return <section className={styles.tool} aria-label="メモの編集" aria-busy={busy || loading}>
    <div className={styles.storageNote}><strong>このブラウザ内に保存</strong><span>メモは自動送信されません。大切な内容はJSONで書き出して手元にも残してください。</span></div>
    {loading && <p className={styles.loading} role="status">メモを読み込んでいます…</p>}
    {storageError && <div className={styles.error} role="alert"><strong>保存領域を利用できません</strong><p>{storageError}</p><p>編集中の内容は画面に残しています。保存設定を確認し、再試行してください。</p><button className="button-secondary" disabled={busy} type="button" onClick={() => void run(async () => { await Promise.all([memos.reload(), groups.reload()]); return true; })}>保存領域を再確認</button></div>}
    {formError && <p className={styles.error} role="alert">{formError}</p>}
    <p className={styles.status} role="status" aria-live="polite" hidden={!status || Boolean(notice)}>{notice ? '' : status}</p>
    <OperationNotice message={formError || storageError ? '' : notice} />

    <div ref={workspaceRef} className={`${styles.workspaceFrame} ${fitWorkspace ? styles.fitted : ''}`}>
      <div className={styles.workspaceToolbar}>
        <button type="button" className="button-secondary" aria-controls="memo-workspace" onClick={toggleWorkspaceFit}>
          <Icon name={fitWorkspace ? 'shrink' : 'expand'} size={16} />
          {fitWorkspace ? '通常表示に戻す' : '画面にフィット'}
        </button>
      </div>
    <div id="memo-workspace" className={styles.workspace}>
      <aside className={styles.listPane} aria-label="メモ一覧とグループ">
        <div className={styles.listHeader}><h2>メモ一覧</h2></div>
        <button type="button" className={`button-link ${styles.newMemo}`} disabled={busy || unavailable} onClick={() => createMemo()}>新しいメモ</button>
        <div className={styles.listScroll}>
        <details className={styles.groupManager}>
          <summary>グループを管理</summary>
          <form onSubmit={addGroup} className={styles.addGroup}>
            <label htmlFor="memo-group-name">新しいグループ名</label>
            <input id="memo-group-name" value={groupName} maxLength={GROUP_NAME_LIMIT} onChange={(event) => setGroupName(event.target.value)} disabled={busy || unavailable} placeholder="例：仕事、アイデア" />
            <div className={styles.groupCreateActions}><label className={styles.colorLabel}>色<input type="color" aria-label="新しいグループの色" value={groupColor} onChange={(event) => setGroupColor(event.target.value)} disabled={busy || unavailable} /></label><button type="submit" className="button-secondary" disabled={busy || unavailable || !groupName.trim()}>グループを追加</button></div>
          </form>
          {sortedGroups.length > 0 && <ul className={styles.managedGroups}>{sortedGroups.map((group, index) => <li key={group.id}>
            <span className={styles.managedGroupName}>{group.name}</span>
            <div className={styles.groupOrderActions}><button type="button" aria-label={`${group.name}を上に移動`} disabled={busy || unavailable || index === 0} onClick={() => moveGroup(index, -1)}>↑</button><button type="button" aria-label={`${group.name}を下に移動`} disabled={busy || unavailable || index === sortedGroups.length - 1} onClick={() => moveGroup(index, 1)}>↓</button><button type="button" aria-label={`${group.name}のグループ設定を開く`} aria-haspopup="dialog" disabled={busy || unavailable} onClick={() => setSettings(group.id)}>設定</button></div>
          </li>)}</ul>}
        </details>
        <p className={styles.resultCount}>{loading ? '読み込み中' : storageError ? '保存領域の確認が必要です' : `${memos.records.length}件のメモ`}</p>
        <div className={styles.tree}>{sections.map(section => <section key={section.id} className={styles.treeGroup} aria-label={`${section.name}のメモ`}>
          <div className={styles.treeHeading}><h3 className={styles.treeTitle}><span className={styles.colorDot} style={{ backgroundColor: section.color }} />{section.name}<span>{section.records.length}</span></h3><button type="button" className={styles.settingsButton} aria-label={`${section.name}のグループ設定を開く`} aria-haspopup="dialog" disabled={busy || unavailable} onClick={() => setSettings(section.id)}>⋯</button></div>
          <ul className={styles.memoList}>{section.records.map((memo, index) => <li key={memo.id} className={styles.memoRow}>
            <button type="button" className={`${styles.memoTitle} ${editor?.record.id === memo.id ? styles.selectedMemo : ''}`} aria-current={editor?.record.id === memo.id ? 'true' : undefined} disabled={busy || unavailable} onClick={() => selectMemo(memo)}><span>{memo.title.trim() || '無題のメモ'}</span></button>
            <div className={styles.memoOrderActions}><button type="button" aria-label={`メモ「${memo.title.trim() || '無題のメモ'}」を上に移動`} disabled={busy || unavailable || index === 0} onClick={() => moveWithinGroup(section.records, memo.id, -1)}>↑</button><button type="button" aria-label={`メモ「${memo.title.trim() || '無題のメモ'}」を下に移動`} disabled={busy || unavailable || index === section.records.length - 1} onClick={() => moveWithinGroup(section.records, memo.id, 1)}>↓</button></div>
          </li>)}</ul>
          {!loading && !storageError && section.records.length === 0 && <p className={styles.emptyList}>メモはありません</p>}
        </section>)}</div>
        </div>
      </aside>

      <div ref={editorPaneRef} className={styles.editorPane} tabIndex={-1}>
        {editor ? <>
          <div className={styles.editorHeading}><h2>{editor.isNew ? '新しいメモ' : 'メモを編集'}</h2><span className={conflict || dirty || editor.isNew ? styles.unsavedBadge : styles.savedBadge}>{conflict ? '内容を確認' : dirty || editor.isNew ? '未保存' : '保存済み'}</span></div>
          {conflict && <div className={styles.conflict} role="alert"><strong>このメモは、ほかの画面で更新または削除されています。</strong><p>編集中の内容は残しています。最新の内容を読み直すか、新しいメモとして保存してください。</p><div className={styles.actions}><button type="button" className="button-secondary" disabled={busy || unavailable} onClick={discardChanges}>最新版を読み直す</button><button type="button" className="button-secondary" disabled={busy || unavailable} onClick={copyDraft}>新しいメモにする</button></div></div>}
          <div className={styles.metaFields}>
          <div className={styles.field}><label htmlFor="memo-title">タイトル</label><input ref={titleRef} id="memo-title" value={editor.record.title} maxLength={TITLE_LIMIT} readOnly={busy || unavailable} onChange={(event) => updateDraft({ title: event.target.value })} placeholder="無題のメモ" /><span className={styles.characterCount}>{editor.record.title.length} / {TITLE_LIMIT}文字</span></div>
          <div className={styles.field}><label htmlFor="memo-group">グループ</label><select id="memo-group" value={selectedGroupId} onChange={(event) => updateDraft({ groupId: event.target.value || null })} disabled={busy || unavailable}><option value="">未分類</option>{sortedGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></div>
          </div>
          <div className={`${styles.field} ${styles.bodyField}`}><label htmlFor="memo-body">本文</label><textarea id="memo-body" value={editor.record.body} maxLength={BODY_LIMIT} readOnly={busy || unavailable} onChange={(event) => updateDraft({ body: event.target.value })} placeholder="ここにメモを書いてください" rows={14} spellCheck={false} /><span className={styles.characterCount}>{editor.record.body.length.toLocaleString('ja-JP')} / 100,000文字</span></div>
          <div className={styles.editorActions}><div className={styles.actions}><button type="button" className="button-link" disabled={busy || unavailable || !dirty || conflict} onClick={() => saveMemo()}>{memos.saving ? '保存しています…' : 'メモを保存'}</button><button type="button" className="button-secondary" disabled={busy || unavailable || !dirty} onClick={discardChanges}>変更を破棄</button></div><button type="button" className={styles.deleteButton} disabled={busy || unavailable || conflict} onClick={deleteMemo}>{editor.isNew ? '下書きを破棄' : 'メモを削除'}</button></div>
          <p className={styles.saveHint}>変更は10分ごと、またはサイト内のリンクで別ページへ移動するときに保存します。{!editor.isNew && <> 最終保存：{formatTime(editor.record.updatedAt)}</>}</p>
        </> : <div className={styles.emptyEditor}><h2>メモを書き留めましょう</h2><p>一覧からメモを選ぶか、「新しいメモ」を押してください。</p><p>編集内容は10分ごとに自動保存します。すぐ残したいときは手動でも保存できます。</p></div>}
      </div>
    </div>
    </div>
    <ToolBackup kind="memo" onBusyChange={setBackupBusy} beforeImport={confirmDiscard} onImported={afterImport} disabled={busy || unavailable} />
    {settings !== null && (settings === '' || settingsGroup) && <MemoGroupSettings key={settings} group={settingsGroup} groups={groups.records} busy={busy || loading} storageError={storageError} onSave={saveGroup} onDelete={() => settingsGroup ? deleteGroup(settingsGroup) : Promise.resolve(false)} onCreate={() => createMemo('')} onClose={() => setSettings(null)} />}
  </section>;
}

'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRecords } from '@/lib/use-records';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import type { GroupRecord, MemoRecord } from '@/lib/tool-models';
import { ToolBackup } from '@/components/tools/tool-backup';
import styles from './memo-tool.module.css';

const ALL_GROUPS = '__all__';
const UNGROUPED = '__ungrouped__';
const TITLE_LIMIT = 120;
const BODY_LIMIT = 100_000;
const GROUP_NAME_LIMIT = 40;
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
function normalizeName(value: string) {
  return value.trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase('ja');
}
function formatTime(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '日時不明';
}

export function MemoTool() {
  const memos = useRecords<MemoRecord>('memos');
  const groups = useRecords<GroupRecord>('memo-groups');
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [filter, setFilter] = useState(ALL_GROUPS);
  const [query, setQuery] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupColor, setGroupColor] = useState('#4778b5');
  const [pendingColors, setPendingColors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const [operating, setOperating] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const operationLock = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const openedFromHome = useRef(false);
  const dirty = editor !== null && fingerprint(editor.record) !== editor.clean;
  useUnsavedChanges(dirty);

  const loading = memos.loading || groups.loading;
  const storageError = memos.error || groups.error;
  const busy = operating || memos.saving || groups.saving || backupBusy;
  const unavailable = loading || Boolean(storageError);
  const sortedGroups = useMemo(() => [...groups.records].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'ja') || a.id.localeCompare(b.id)), [groups.records]);
  const groupIds = useMemo(() => new Set(groups.records.map((group) => group.id)), [groups.records]);
  const currentStored = editor && !editor.isNew ? memos.records.find((memo) => memo.id === editor.record.id) : undefined;
  const conflict = Boolean(editor && !editor.isNew && !loading && !storageError && (!currentStored || (dirty && (currentStored.updatedAt !== editor.record.updatedAt || fingerprint(currentStored) !== editor.clean))));
  const ungroupedCount = memos.records.filter((memo) => !memo.groupId || !groupIds.has(memo.groupId)).length;
  const selectedGroupId = editor?.record.groupId && groupIds.has(editor.record.groupId) ? editor.record.groupId : '';

  const visibleMemos = useMemo(() => {
    const needle = query.trim().normalize('NFKC').toLocaleLowerCase('ja');
    return memos.records.filter((memo) => {
      const isUngrouped = !memo.groupId || !groupIds.has(memo.groupId);
      const inGroup = filter === ALL_GROUPS || (filter === UNGROUPED ? isUngrouped : memo.groupId === filter);
      return inGroup && `${memo.title}\n${memo.body}`.normalize('NFKC').toLocaleLowerCase('ja').includes(needle);
    }).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.id.localeCompare(b.id));
  }, [memos.records, query, filter, groupIds]);

  useEffect(() => {
    if (filter !== ALL_GROUPS && filter !== UNGROUPED && !loading && !groupIds.has(filter)) setFilter(UNGROUPED);
  }, [filter, groupIds, loading]);

  useEffect(() => {
    if (!editor || editor.isNew || dirty || loading || busy || storageError) return;
    const current = memos.records.find((memo) => memo.id === editor.record.id);
    if (!current) return;
    if (current.updatedAt !== editor.record.updatedAt || fingerprint(current) !== editor.clean) setEditor(editorFor(current));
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

  function confirmDiscard() {
    return !dirty || window.confirm('保存していない変更があります。変更を破棄して続けますか？');
  }
  async function run(operation: () => Promise<void>) {
    if (operationLock.current || memos.saving || groups.saving || backupBusy) return;
    operationLock.current = true;
    setOperating(true);
    setNotice('');
    setFormError('');
    try { await operation(); }
    catch { setFormError('操作を完了できませんでした。入力内容を控え、再試行してください。'); }
    finally { operationLock.current = false; setOperating(false); }
  }
  function createMemo() {
    if (busy || unavailable || !confirmDiscard()) return;
    const now = new Date().toISOString();
    const record: MemoRecord = { id: newId('memo'), title: '', body: '', groupId: groupIds.has(filter) ? filter : null, createdAt: now, updatedAt: now };
    setEditor({ record, clean: fingerprint(record), isNew: true });
    setNotice(''); setFormError('');
    window.requestAnimationFrame(() => titleRef.current?.focus());
  }
  function selectMemo(record: MemoRecord) {
    if (busy || unavailable || editor?.record.id === record.id || !confirmDiscard()) return;
    setEditor(editorFor(record)); setNotice(''); setFormError('');
  }
  function selectFilter(next: string) {
    if (busy || unavailable || next === filter || !confirmDiscard()) return;
    setFilter(next); setEditor(null); setNotice(''); setFormError('');
  }
  function updateDraft(next: Partial<Pick<MemoRecord, 'title' | 'body' | 'groupId'>>) {
    setEditor((current) => current ? { ...current, record: { ...current.record, ...next } } : null);
    setNotice(''); setFormError('');
  }
  function saveMemo() {
    if (!editor || busy || unavailable || conflict) return;
    if (!editor.record.title.trim() && !editor.record.body.trim()) { setFormError('タイトルか本文を入力してください。'); return; }
    if (editor.record.title.length > TITLE_LIMIT || editor.record.body.length > BODY_LIMIT) { setFormError('入力文字数の上限を確認してください。'); return; }
    const record = { ...editor.record, groupId: selectedGroupId || null, updatedAt: new Date().toISOString() };
    void run(async () => {
      if (await memos.save(record)) { setEditor(editorFor(record)); setNotice('このブラウザにメモを保存しました。'); }
    });
  }
  function deleteMemo() {
    if (!editor || busy || unavailable) return;
    if (editor.isNew) {
      if (confirmDiscard()) { setEditor(null); setNotice('下書きを破棄しました。'); setFormError(''); }
      return;
    }
    const message = dirty ? '保存していない変更も破棄し、このメモを削除します。元に戻せません。よろしいですか？' : 'このメモを削除します。元に戻せません。よろしいですか？';
    if (!window.confirm(message)) return;
    const id = editor.record.id;
    void run(async () => { if (await memos.remove(id)) { setEditor(null); setNotice('メモを削除しました。'); } });
  }
  function discardChanges() {
    if (busy || unavailable || !confirmDiscard()) return;
    setEditor(currentStored ? editorFor(currentStored) : null); setFormError(''); setNotice(currentStored ? '保存済みの最新内容を表示しました。' : '保存済みのメモが見つからないため、編集中の表示を閉じました。');
  }
  function copyDraft() {
    if (!editor || busy || unavailable) return;
    const now = new Date().toISOString();
    const blank: MemoRecord = { id: newId('memo'), title: '', body: '', groupId: null, createdAt: now, updatedAt: now };
    setEditor({ record: { ...editor.record, id: blank.id, createdAt: now, updatedAt: now, groupId: selectedGroupId || null }, clean: fingerprint(blank), isNew: true });
    setNotice('編集中の内容を新しいメモにしました。保存すると追加されます。');
  }
  function addGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || unavailable) return;
    const name = groupName.trim();
    if (!name || name.length > GROUP_NAME_LIMIT) { setFormError('グループ名を1〜40文字で入力してください。'); return; }
    if (groups.records.some((group) => normalizeName(group.name) === normalizeName(name))) { setFormError('同じ名前のグループがあります。別の名前を入力してください。'); return; }
    const order = Math.max(-1, ...groups.records.map((group) => group.order)) + 1;
    if (!Number.isSafeInteger(order)) { setFormError('グループの並び順を確認できません。並び替えを行ってから再試行してください。'); return; }
    const record: GroupRecord = { id: newId('group'), name, color: groupColor, order };
    void run(async () => { if (await groups.save(record)) { setGroupName(''); setNotice(`「${name}」を追加しました。`); } });
  }
  function saveGroupColor(group: GroupRecord) {
    if (busy || unavailable) return;
    const color = pendingColors[group.id] ?? group.color;
    if (!/^#[0-9a-f]{6}$/i.test(color)) { setFormError('グループの色を選んでください。'); return; }
    void run(async () => { if (await groups.save({ ...group, color })) { setPendingColors((current) => { const next = { ...current }; delete next[group.id]; return next; }); setNotice(`「${group.name}」の色を保存しました。`); } });
  }
  function moveGroup(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (busy || unavailable || target < 0 || target >= sortedGroups.length) return;
    const next = [...sortedGroups];
    [next[index], next[target]] = [next[target], next[index]];
    void run(async () => { if (await groups.saveMany(next.map((group, order) => ({ ...group, order })))) setNotice('グループの並び順を保存しました。'); });
  }
  function deleteGroup(group: GroupRecord) {
    if (busy || unavailable) return;
    const message = `${dirty ? '保存していないメモの変更は破棄されます。\n' : ''}グループ「${group.name}」を削除します。メモ自体は削除せず、未分類として表示します。よろしいですか？`;
    if (!window.confirm(message)) return;
    void run(async () => {
      if (await groups.remove(group.id)) { setEditor(null); if (filter === group.id) setFilter(UNGROUPED); setNotice('グループを削除しました。メモは残っています。'); }
    });
  }
  async function afterImport() {
    await Promise.all([memos.reload(), groups.reload()]);
    setEditor(null); setNotice(''); setFormError('');
  }

  return <section className={styles.tool} aria-label="メモの編集" aria-busy={busy || loading}>
    <div className={styles.storageNote}><strong>このブラウザ内に保存</strong><span>メモは自動送信されません。大切な内容はJSONで書き出して手元にも残してください。</span></div>
    {loading && <p className={styles.loading} role="status">メモを読み込んでいます…</p>}
    {storageError && <div className={styles.error} role="alert"><strong>保存領域を利用できません</strong><p>{storageError}</p><p>編集中の内容は画面に残しています。保存設定を確認し、再試行してください。</p><button className="button-secondary" disabled={busy} type="button" onClick={() => void run(async () => { await Promise.all([memos.reload(), groups.reload()]); })}>保存領域を再確認</button></div>}
    {formError && <p className={styles.error} role="alert">{formError}</p>}
    <p className={styles.status} role="status" aria-live="polite">{busy ? '処理しています…' : notice || (dirty ? '編集中の変更はまだ保存されていません。' : '')}</p>

    <div className={styles.workspace}>
      <aside className={styles.listPane} aria-label="メモ一覧とグループ">
        <div className={styles.listHeader}><h2>メモ一覧</h2><button type="button" className="button-link" disabled={busy || unavailable} onClick={createMemo}>新しいメモ</button></div>
        <label className={styles.searchLabel} htmlFor="memo-search">タイトル・本文を検索</label>
        <input id="memo-search" className={styles.searchInput} type="search" placeholder="キーワードを入力" value={query} onChange={(event) => setQuery(event.target.value)} disabled={unavailable || busy} autoComplete="off" />
        <div className={styles.filterList} aria-label="グループで絞り込み">
          <button type="button" className={filter === ALL_GROUPS ? styles.activeFilter : ''} aria-pressed={filter === ALL_GROUPS} disabled={busy || unavailable} onClick={() => selectFilter(ALL_GROUPS)}><span>すべてのメモ</span><span>{memos.records.length}</span></button>
          <button type="button" className={filter === UNGROUPED ? styles.activeFilter : ''} aria-pressed={filter === UNGROUPED} disabled={busy || unavailable} onClick={() => selectFilter(UNGROUPED)}><span>未分類</span><span>{ungroupedCount}</span></button>
          {sortedGroups.map((group) => <button key={group.id} type="button" className={filter === group.id ? styles.activeFilter : ''} aria-pressed={filter === group.id} disabled={busy || unavailable} onClick={() => selectFilter(group.id)}><span className={styles.groupLabel}><span className={styles.colorDot} style={{ backgroundColor: group.color }} />{group.name}</span><span>{memos.records.filter((memo) => memo.groupId === group.id).length}</span></button>)}
        </div>
        <details className={styles.groupManager}>
          <summary>グループを管理</summary>
          <form onSubmit={addGroup} className={styles.addGroup}>
            <label htmlFor="memo-group-name">新しいグループ名</label>
            <input id="memo-group-name" value={groupName} maxLength={GROUP_NAME_LIMIT} onChange={(event) => setGroupName(event.target.value)} disabled={busy || unavailable} placeholder="例：仕事、アイデア" />
            <div className={styles.groupCreateActions}><label className={styles.colorLabel}>色<input type="color" aria-label="新しいグループの色" value={groupColor} onChange={(event) => setGroupColor(event.target.value)} disabled={busy || unavailable} /></label><button type="submit" className="button-secondary" disabled={busy || unavailable || !groupName.trim()}>グループを追加</button></div>
          </form>
          {sortedGroups.length > 0 && <ul className={styles.managedGroups}>{sortedGroups.map((group, index) => <li key={group.id}>
            <span className={styles.managedGroupName}>{group.name}</span>
            <div className={styles.groupColorActions}><input type="color" aria-label={`${group.name}の色`} value={pendingColors[group.id] ?? group.color} onChange={(event) => setPendingColors((current) => ({ ...current, [group.id]: event.target.value }))} disabled={busy || unavailable} /><button type="button" disabled={busy || unavailable || !pendingColors[group.id] || pendingColors[group.id] === group.color} onClick={() => saveGroupColor(group)}>色を保存</button></div>
            <div className={styles.groupOrderActions}><button type="button" aria-label={`${group.name}を上に移動`} disabled={busy || unavailable || index === 0} onClick={() => moveGroup(index, -1)}>↑ 上へ</button><button type="button" aria-label={`${group.name}を下に移動`} disabled={busy || unavailable || index === sortedGroups.length - 1} onClick={() => moveGroup(index, 1)}>↓ 下へ</button><button type="button" className={styles.dangerText} aria-label={`${group.name}を削除`} disabled={busy || unavailable} onClick={() => deleteGroup(group)}>削除</button></div>
          </li>)}</ul>}
        </details>
        <p className={styles.resultCount} role="status">{loading ? '読み込み中' : storageError ? '保存領域の確認が必要です' : `${visibleMemos.length}件のメモ`}{query && <button type="button" onClick={() => setQuery('')} disabled={busy || unavailable}>検索を解除</button>}</p>
        <ul className={styles.memoList}>{visibleMemos.map((memo) => {
          const group = groups.records.find((item) => item.id === memo.groupId);
          return <li key={memo.id}><button type="button" className={editor?.record.id === memo.id ? styles.selectedMemo : ''} aria-current={editor?.record.id === memo.id ? 'true' : undefined} disabled={busy || unavailable} onClick={() => selectMemo(memo)}><strong>{memo.title.trim() || '無題のメモ'}</strong><span className={styles.preview}>{memo.body.trim().slice(0, 80) || '本文なし'}</span><span className={styles.memoMeta}><span>{group?.name || '未分類'}</span><time dateTime={memo.updatedAt}>{formatTime(memo.updatedAt)}</time></span></button></li>;
        })}</ul>
        {!loading && !storageError && visibleMemos.length === 0 && <p className={styles.emptyList}>{query ? '条件に合うメモがありません。別のキーワードを試してください。' : 'メモはまだありません。「新しいメモ」から作成できます。'}</p>}
      </aside>

      <div className={styles.editorPane}>
        {editor ? <>
          <div className={styles.editorHeading}><h2>{editor.isNew ? '新しいメモ' : 'メモを編集'}</h2><span className={conflict || dirty || editor.isNew ? styles.unsavedBadge : styles.savedBadge}>{conflict ? '内容を確認' : dirty || editor.isNew ? '未保存' : '保存済み'}</span></div>
          {conflict && <div className={styles.conflict} role="alert"><strong>このメモは、ほかの画面で更新または削除されています。</strong><p>編集中の内容は残しています。最新の内容を読み直すか、新しいメモとして保存してください。</p><div className={styles.actions}><button type="button" className="button-secondary" disabled={busy || unavailable} onClick={discardChanges}>最新版を読み直す</button><button type="button" className="button-secondary" disabled={busy || unavailable} onClick={copyDraft}>新しいメモにする</button></div></div>}
          <div className={styles.field}><label htmlFor="memo-title">タイトル</label><input ref={titleRef} id="memo-title" value={editor.record.title} maxLength={TITLE_LIMIT} readOnly={busy || unavailable} onChange={(event) => updateDraft({ title: event.target.value })} placeholder="無題のメモ" /><span className={styles.characterCount}>{editor.record.title.length} / {TITLE_LIMIT}文字</span></div>
          <div className={styles.field}><label htmlFor="memo-group">グループ</label><select id="memo-group" value={selectedGroupId} onChange={(event) => updateDraft({ groupId: event.target.value || null })} disabled={busy || unavailable}><option value="">未分類</option>{sortedGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></div>
          <div className={styles.field}><label htmlFor="memo-body">本文</label><textarea id="memo-body" value={editor.record.body} maxLength={BODY_LIMIT} readOnly={busy || unavailable} onChange={(event) => updateDraft({ body: event.target.value })} placeholder="ここにメモを書いてください" rows={14} spellCheck={false} /><span className={styles.characterCount}>{editor.record.body.length.toLocaleString('ja-JP')} / 100,000文字</span></div>
          <div className={styles.editorActions}><div className={styles.actions}><button type="button" className="button-link" disabled={busy || unavailable || !dirty || conflict} onClick={saveMemo}>{memos.saving ? '保存しています…' : 'メモを保存'}</button><button type="button" className="button-secondary" disabled={busy || unavailable || !dirty} onClick={discardChanges}>変更を破棄</button></div><button type="button" className={styles.deleteButton} disabled={busy || unavailable} onClick={deleteMemo}>{editor.isNew ? '下書きを破棄' : 'メモを削除'}</button></div>
          <p className={styles.saveHint}>自動保存は行いません。編集後は「メモを保存」を押してください。{!editor.isNew && <> 最終保存：{formatTime(editor.record.updatedAt)}</>}</p>
        </> : <div className={styles.emptyEditor}><h2>メモを書き留めましょう</h2><p>一覧からメモを選ぶか、「新しいメモ」を押してください。</p><p>入力した内容は、保存するまでこの画面だけの下書きです。</p></div>}
      </div>
    </div>
    <ToolBackup kind="memo" onBusyChange={setBackupBusy} beforeImport={confirmDiscard} onImported={afterImport} disabled={busy || unavailable} />
  </section>;
}

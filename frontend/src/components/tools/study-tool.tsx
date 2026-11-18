'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRecords } from '@/lib/use-records';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import {
  getStudyCategories, parseStudyQuestion, type StudyQuestion,
  type StudyCategoryRecord, type StudyReviewRecord,
} from '@/lib/study-utils';
import {
  addStudyCategory, renameStudyCategory, deleteStudyCategory, deleteStudyQuestion,
  saveStudyQuestions, recordStudyResult,
} from '@/lib/browser-storage';
import { ToolBackup } from './tool-backup';
import { StudyQuestionForm } from './study-question-form';
import { StudySession } from './study-session';
import styles from './study-tool.module.css';

type Editor = { questions: StudyQuestion[]; baseline: string; originals: StudyQuestion[]; isNew: boolean };
function blankQuestion(category: string): StudyQuestion {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), category, prompt: '', choices: Array.from({length: 4}, () => ({ id: crypto.randomUUID(), text: '', explanation: '', isCorrect: false })), explanation: '', createdAt: now, updatedAt: now };
}

export function StudyTool() {
  const questions = useRecords<StudyQuestion>('study-questions');
  const categoryData = useRecords<StudyCategoryRecord>('study-categories');
  const reviews = useRecords<StudyReviewRecord>('study-review');
  const [selected, setSelected] = useState('');
  const [tab, setTab] = useState<'solve' | 'manage'>('solve');
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [activeSession, setActiveSession] = useState(false);
  const [sessionVersion, setSessionVersion] = useState(0);
  const [categoryEditor, setCategoryEditor] = useState<{ original?: string; name: string } | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [operating, setOperating] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const lock = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const scrollAfterSave = useRef(false);
  const categories = useMemo(() => getStudyCategories(questions.records, categoryData.records), [questions.records, categoryData.records]);
  const currentCategory = categories.includes(selected) ? selected : categories[0] ?? '';
  const categoryQuestions = useMemo(() => questions.records.filter(question => question.category === currentCategory)
    .sort((a,b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)), [questions.records, currentCategory]);
  const filtered = categoryQuestions.filter(question => question.prompt.normalize('NFKC').toLocaleLowerCase('ja').includes(query.trim().normalize('NFKC').toLocaleLowerCase('ja')));
  const dirty = editor !== null && JSON.stringify(editor.questions) !== editor.baseline;
  const busy = operating || backupBusy;
  const unavailable = questions.loading || categoryData.loading || reviews.loading || Boolean(questions.error || categoryData.error || reviews.error);
  useUnsavedChanges(dirty || activeSession);
  const storageError = questions.error || categoryData.error || reviews.error;

  useLayoutEffect(() => {
    if (!scrollAfterSave.current || editor || busy || unavailable || tab !== 'manage') return;
    scrollAfterSave.current = false;
    workspaceRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [editor, busy, unavailable, tab]);

  function allowLeave() {
    return !(dirty || activeSession) || window.confirm(dirty ? '保存していない問題があります。変更を破棄して続けますか？' : '演習の途中です。カテゴリへ戻りますか？');
  }
  function changeContext(category: string, mode = tab) {
    if (busy || !allowLeave()) return;
    setSelected(category); setTab(mode); setEditor(null); setQuery(''); setError(''); setMessage('');
    setActiveSession(false); setSessionVersion(version => version + 1);
  }
  async function refresh() { await Promise.all([questions.reload(), categoryData.reload(), reviews.reload()]); }
  async function run(operation: () => Promise<void>) {
    if (lock.current || busy || unavailable) return;
    lock.current = true; setOperating(true); setError(''); setMessage('');
    try { await operation(); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : '操作を完了できませんでした。入力内容を残しています。'); }
    finally { lock.current = false; setOperating(false); }
  }
  function openQuestion(question?: StudyQuestion, duplicate = false) {
    if (busy || unavailable || !currentCategory || !allowLeave()) return;
    let record = question ? structuredClone(question) : blankQuestion(currentCategory);
    if (duplicate) {
      const now = new Date().toISOString();
      record = { ...record, id: crypto.randomUUID(), createdAt: now, updatedAt: now, choices: record.choices.map(choice => ({...choice, id: crypto.randomUUID()})) };
    }
    const list = [record];
    setEditor({ questions: list, baseline: JSON.stringify(list), originals: question && !duplicate ? [structuredClone(question)] : [], isNew: !question || duplicate });
    setActiveSession(false); setError(''); setMessage(''); setTab('manage');
    requestAnimationFrame(() => contentRef.current?.focus());
  }
  function saveQuestions() {
    if (!editor) return;
    const snapshot = editor;
    void run(async () => {
      const records = snapshot.questions.map(question => {
        if (!categories.includes(question.category)) throw new Error('登録先カテゴリを選んでください。');
        return parseStudyQuestion({...question, updatedAt: new Date().toISOString()});
      });
      await saveStudyQuestions(records, snapshot.originals);
      scrollAfterSave.current = true;
      setSelected(records[0].category); setEditor(null); setQuery(''); setTab('manage');
      setMessage(records.length + '件の問題を保存しました。');
    });
  }
  function deleteQuestion(question: StudyQuestion) {
    if (!window.confirm('この問題を削除します。復習対象からも除かれます。よろしいですか？')) return;
    void run(async () => { await deleteStudyQuestion(question.id); setMessage('問題を削除しました。'); });
  }
  function saveCategory() {
    if (!categoryEditor) return;
    void run(async () => {
      const name = categoryEditor.name.trim();
      if (categoryEditor.original) await renameStudyCategory(categoryEditor.original, name);
      else await addStudyCategory(name);
      setSelected(name); setCategoryEditor(null); setEditor(null); setActiveSession(false);
      setSessionVersion(version => version + 1); setMessage('カテゴリを保存しました。');
    });
  }
  function removeCategory() {
    if (!currentCategory || !allowLeave()) return;
    if (!window.confirm('カテゴリ「' + currentCategory + '」を削除します。' + categoryQuestions.length + '件の問題は削除せず「未分類」へ移します。よろしいですか？')) return;
    void run(async () => {
      await deleteStudyCategory(currentCategory); setEditor(null); setActiveSession(false); setSelected('未分類');
      setSessionVersion(version => version + 1); setMessage('カテゴリを削除しました。問題は未分類に残しています。');
    });
  }

  return (
    <section className={styles.tool} aria-label="学習ノート" aria-busy={busy || unavailable}>
      <div className={styles.storage}><strong>このブラウザ内に保存</strong><p>カテゴリごとに問題を管理・演習できます。問題と復習対象はブラウザ内に保存します。</p></div>
      {storageError && <div role="alert" className={styles.error}><p>{storageError}</p><button type="button" className="button-secondary" onClick={() => void refresh()}>保存先を再確認</button></div>}
      {error && !editor && <p role="alert" className={styles.error}>{error}</p>}
      <p role="status" className={styles.status}>{busy ? '処理しています…' : message}</p>
      <div ref={workspaceRef} className={styles.workspace}>
        <aside className={styles.categoryPane} aria-label="学習カテゴリ">
          <h2>カテゴリ</h2>
          <label className={styles.mobileCategory}>カテゴリを選択<select aria-label="カテゴリを選択" value={currentCategory} disabled={busy || unavailable} onChange={event => changeContext(event.target.value)}>{!categories.length && <option value="">カテゴリがありません</option>}{categories.map(category => <option key={category}>{category}</option>)}</select></label>
          <ul className={styles.categoryList}>{categories.map(category => <li key={category}><button type="button" className={category === currentCategory ? styles.selected : ''} aria-pressed={category === currentCategory} disabled={busy || unavailable} onClick={() => changeContext(category)}><span>{category}</span><small>{questions.records.filter(question => question.category === category).length}問</small></button></li>)}</ul>
          <div className={styles.actions}>
            <button type="button" className="button-secondary" disabled={busy || unavailable} onClick={() => { if (allowLeave()) setCategoryEditor({name: ''}); }}>カテゴリを追加</button>
            {currentCategory && <><button type="button" className="button-secondary" disabled={busy || unavailable} onClick={() => { if (allowLeave()) setCategoryEditor({original: currentCategory, name: currentCategory}); }}>名前を変更</button><button type="button" className={styles.delete} disabled={busy || unavailable || currentCategory === '未分類'} onClick={removeCategory}>カテゴリを削除</button></>}
          </div>
          {categoryEditor && <form className={styles.categoryForm} onSubmit={event => { event.preventDefault(); saveCategory(); }}><label>カテゴリ名<input autoFocus value={categoryEditor.name} maxLength={40} onChange={event => setCategoryEditor({...categoryEditor, name: event.target.value})} /></label><p>40文字まで。同じ名前は登録できません。</p>{error && <p role="alert" className={styles.error}>{error}</p>}<div className={styles.actions}><button type="submit" className="button-link" disabled={busy || !categoryEditor.name.trim()}>カテゴリを保存</button><button type="button" className="button-secondary" disabled={busy} onClick={() => setCategoryEditor(null)}>キャンセル</button></div></form>}
        </aside>
        <div ref={contentRef} tabIndex={-1} className={styles.content}>
          <h2>{currentCategory || 'カテゴリを追加してください'}</h2>
          <div className={styles.tabs} role="tablist" aria-label="学習と問題管理">
            {(['solve','manage'] as const).map(mode => <button key={mode} type="button" role="tab" id={'study-tab-' + mode} aria-controls="study-panel" aria-selected={tab === mode} tabIndex={tab === mode ? 0 : -1} onKeyDown={event => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === 'Home' ? 'solve' : event.key === 'End' ? 'manage' : mode === 'solve' ? 'manage' : 'solve';
              if (busy || !allowLeave()) return;
              setTab(next); setEditor(null); setActiveSession(false); setSessionVersion(version => version + 1);
              document.getElementById('study-tab-' + next)?.focus();
            }} onClick={() => changeContext(currentCategory, mode)} disabled={busy || unavailable}>{mode === 'solve' ? '問題を解く' : '問題を管理'}</button>)}
          </div>
          <div role="tabpanel" id="study-panel" aria-labelledby={'study-tab-' + tab}>
            {!currentCategory ? <p>「カテゴリを追加」から学習する分野を登録してください。</p> : tab === 'manage' ? (
              editor ? <StudyQuestionForm key={editor.questions[0].id} questions={editor.questions} categories={categories} isNew={editor.isNew} busy={busy || unavailable} error={error} onChange={next => {setEditor({...editor, questions: next}); setError('');}} onSave={saveQuestions} onCancel={() => {if (allowLeave()) {setEditor(null); setError('');}}} /> : (
                <>
                  <div className={`${styles.heading} ${styles.manageHeading}`}><h3>{currentCategory}の問題 {categoryQuestions.length}件</h3><button type="button" className="button-link" disabled={busy || unavailable} onClick={() => openQuestion()}>問題を追加</button></div>
                  <label>問題文を検索<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
                  {!filtered.length && <p className={styles.empty}>{query ? '検索条件に一致する問題はありません。' : 'まだ問題が登録されていません。'}</p>}
                  <ul className={styles.questionList}>{filtered.map(question => <li key={question.id}><strong>問題 {categoryQuestions.findIndex(item => item.id === question.id) + 1}</strong><p className={styles.questionPreview}>{question.prompt}</p><small>選択肢 {question.choices.length}件</small><div className={styles.actions}><button type="button" className="button-secondary" disabled={busy} onClick={() => openQuestion(question)}>編集</button><button type="button" className="button-secondary" disabled={busy} onClick={() => openQuestion(question,true)}>複製</button><button type="button" className={styles.delete} disabled={busy} onClick={() => deleteQuestion(question)}>削除</button></div></li>)}</ul>
                </>
              )
            ) : (
              <>
                {!categoryQuestions.length && <div className={styles.actions}><p>まだ問題が登録されていません。</p><button type="button" className="button-link" disabled={busy || unavailable} onClick={() => openQuestion()}>問題を追加</button></div>}
                <StudySession key={currentCategory + '-' + sessionVersion} questions={categoryQuestions} reviewIds={reviews.records.map(record => record.id)} busy={busy || unavailable} onActiveChange={setActiveSession} onResult={async (id,correct,review) => {
                  try {await recordStudyResult(id,correct,review); await reviews.reload(); setError(''); return true;}
                  catch (cause) {setError(cause instanceof Error ? cause.message : '復習対象を保存できませんでした。'); return false;}
                }} />
              </>
            )}
          </div>
        </div>
      </div>
      <ToolBackup kind="study" disabled={busy || unavailable} beforeImport={allowLeave} onBusyChange={setBackupBusy} onImported={async () => {await refresh(); setEditor(null); setActiveSession(false); setSessionVersion(version=>version+1);}} />
    </section>
  );
}

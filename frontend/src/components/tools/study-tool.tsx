'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRecords } from '@/lib/use-records';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import { getStudyCategories, gradeAnswer, parseStudyQuestion, type StudyQuestion } from '@/lib/study-utils';
import { ToolBackup } from './tool-backup';
import styles from './study-tool.module.css';

type Editor = { record: StudyQuestion; baseline: string; isNew: boolean };
const fingerprint = (record: StudyQuestion) => JSON.stringify(record);
const editorFor = (record: StudyQuestion): Editor => ({ record, baseline: fingerprint(record), isNew: false });
const newId = () => crypto.randomUUID();
function blankQuestion(): StudyQuestion {
  const now = new Date().toISOString();
  return { id: newId(), category: '', prompt: '', choices: Array.from({ length: 4 }, () => ({ id: newId(), text: '', explanation: '', isCorrect: false })), explanation: '', createdAt: now, updatedAt: now };
}

export function StudyTool() {
  const questions = useRecords<StudyQuestion>('study-questions');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [answerCategory, setAnswerCategory] = useState<string | null>(null);
  const [answerId, setAnswerId] = useState<string | null>(null);
  const [answerSnapshot, setAnswerSnapshot] = useState<StudyQuestion | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [operating, setOperating] = useState(false);
  const lock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const dirty = editor !== null && fingerprint(editor.record) !== editor.baseline;
  useUnsavedChanges(dirty);
  const busy = questions.saving || backupBusy || operating;
  const unavailable = questions.loading || Boolean(questions.error);
  const stored = editor && !editor.isNew ? questions.records.find(q => q.id === editor.record.id) : undefined;
  const conflict = Boolean(editor && !editor.isNew && !unavailable && (!stored || (dirty && fingerprint(stored) !== editor.baseline)));
  const categories = useMemo(() => getStudyCategories(questions.records), [questions.records]);
  const visible = useMemo(() => {
    const needle = query.trim().normalize('NFKC').toLocaleLowerCase('ja');
    return questions.records.filter(q => (!categoryFilter || q.category === categoryFilter) && `${q.category} ${q.prompt}`.normalize('NFKC').toLocaleLowerCase('ja').includes(needle)).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.id.localeCompare(b.id));
  }, [questions.records, query, categoryFilter]);
  const answerQuestions = useMemo(() => questions.records.filter(q => q.category === answerCategory).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id)), [questions.records, answerCategory]);
  const currentQuestion = answerQuestions.find(q => q.id === answerId) ?? answerQuestions[0];
  // Keep one immutable question through answer selection and grading, even when another tab updates it.
  const activeQuestion = answerSnapshot ?? currentQuestion;

  useEffect(() => {
    if (!editor || editor.isNew || dirty || busy || unavailable) return;
    const current = questions.records.find(q => q.id === editor.record.id);
    if (current && fingerprint(current) !== editor.baseline) setEditor(editorFor(current));
  }, [questions.records, editor, dirty, busy, unavailable]);
  useEffect(() => { if (categoryFilter && !unavailable && !categories.includes(categoryFilter)) setCategoryFilter(''); }, [categories, categoryFilter, unavailable]);

  function discardAllowed() { return !dirty || window.confirm('保存していない変更があります。変更を破棄して続けますか？'); }
  function resetAnswer(question?: StudyQuestion) { setAnswerId(question?.id ?? null); setAnswerSnapshot(question ?? null); setChosen([]); setResult(null); setFormError(''); }
  function focusHeading() { requestAnimationFrame(() => heading.current?.focus()); }
  function create() {
    if (busy || unavailable || !discardAllowed()) return;
    const record = blankQuestion(); setEditor({ record, baseline: fingerprint(record), isNew: true }); setMessage(''); setFormError('');
  }
  function edit(record: StudyQuestion) {
    if (busy || unavailable || (editor?.record.id === record.id) || !discardAllowed()) return;
    setEditor(editorFor(record)); setMessage(''); setFormError('');
  }
  function patch(value: Partial<StudyQuestion>) { setEditor(current => current ? { ...current, record: { ...current.record, ...value } } : null); setFormError(''); setMessage(''); }
  async function run(operation: () => Promise<void>) {
    if (lock.current || busy || unavailable) return;
    lock.current = true; setOperating(true); setFormError(''); setMessage('');
    try { await operation(); } catch (cause) { setFormError(cause instanceof Error ? cause.message : '操作を完了できませんでした。再試行してください。'); }
    finally { lock.current = false; setOperating(false); }
  }
  function save(event: FormEvent) {
    event.preventDefault(); if (!editor || conflict || busy || unavailable) return;
    let record: StudyQuestion;
    try { record = parseStudyQuestion({ ...editor.record, updatedAt: new Date().toISOString() }); }
    catch (cause) { setFormError(cause instanceof Error ? cause.message : '入力内容を確認してください。'); return; }
    void run(async () => { if (await questions.save(record)) { setEditor(editorFor(record)); setMessage('このブラウザ内に問題を保存しました。'); } });
  }
  function remove() {
    if (!editor || busy || unavailable || conflict) return;
    if (editor.isNew) { if (discardAllowed()) { setEditor(null); setFormError(''); } return; }
    if (!window.confirm('この問題を削除します。未保存の変更も失われます。元に戻せません。よろしいですか？')) return;
    const id = editor.record.id;
    void run(async () => { if (await questions.remove(id)) { setEditor(null); setMessage('問題を削除しました。'); } });
  }
  function reloadEditor() {
    if (busy || unavailable || !discardAllowed()) return;
    setEditor(stored ? editorFor(stored) : null); setFormError(''); setMessage('保存済みの最新内容を確認しました。');
  }
  function startAnswers(category: string) {
    if (busy || unavailable || !discardAllowed()) return;
    const first = questions.records.filter(q => q.category === category).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id))[0];
    setEditor(null); setAnswerCategory(category); resetAnswer(first); setMessage(''); focusHeading();
  }
  function submitAnswer() {
    if (!activeQuestion || chosen.length === 0 || unavailable || busy) return;
    try { setResult(gradeAnswer(activeQuestion, chosen)); setAnswerSnapshot(activeQuestion); }
    catch (cause) { setFormError(cause instanceof Error ? cause.message : '回答を確認してください。'); }
  }
  async function afterImport() { await questions.reload(); setEditor(null); setAnswerCategory(null); resetAnswer(); setMessage(''); }

  return <section className={styles.tool} aria-label="学習ノート" aria-busy={busy || questions.loading}>
    <div className={styles.storage}><strong>このブラウザ内に保存</strong><p>自分で問題を登録して、カテゴリごとに繰り返し学習できます。大切な問題はJSONでも書き出してください。外部への自動送信はありません。</p></div>
    {questions.loading && <p role="status">問題を読み込んでいます…</p>}
    {questions.error && <div className={styles.error} role="alert"><strong>保存領域を利用できません</strong><p>{questions.error}</p><p>下書きは画面に残しています。設定を確認し、再試行してください。</p><button type="button" className="button-secondary" disabled={busy} onClick={() => void questions.reload()}>保存領域を再確認</button></div>}
    {formError && <p className={styles.error} role="alert">{formError}</p>}
    <p className={styles.status} role="status">{busy ? '処理しています…' : message || (dirty ? '編集中の変更はまだ保存されていません。' : '')}</p>
    {answerCategory !== null ? <div className={styles.answer}>
      <div className={styles.heading}><h2 ref={heading} tabIndex={-1}>{answerCategory}の回答</h2><button type="button" className="button-secondary" disabled={busy} onClick={() => { setAnswerCategory(null); resetAnswer(); }}>登録ホームへ</button></div>
      {activeQuestion ? <>
        <p className={styles.count}>問題 {Math.max(0, answerQuestions.findIndex(q => q.id === activeQuestion.id)) + 1} / {Math.max(1, answerQuestions.length)} ・正解は1つ以上あります</p>
        <h3 className={styles.prompt}>{activeQuestion.prompt}</h3>
        <fieldset className={styles.answerOptions} disabled={unavailable || busy || result !== null}><legend>正しい選択肢をすべて選んでください</legend>{activeQuestion.choices.map((choice, index) => <label key={choice.id} className={result === null ? styles.option : choice.isCorrect ? styles.correctOption : chosen.includes(choice.id) ? styles.wrongOption : styles.option}>
          <span className={styles.optionLine}><input type="checkbox" checked={chosen.includes(choice.id)} onChange={event => { if (!answerSnapshot) setAnswerSnapshot(activeQuestion); setChosen(previous => event.target.checked ? [...previous, choice.id] : previous.filter(id => id !== choice.id)); }} /><strong>選択肢{index + 1}</strong>{result !== null && <span>{choice.isCorrect ? '正解' : chosen.includes(choice.id) ? '誤って選択' : '不正解'}</span>}</span>
          <span className={styles.prewrap}>{choice.text}</span>
        </label>)}</fieldset>
        {result === null ? <button type="button" className="button-link" disabled={!chosen.length || unavailable || busy} onClick={submitAnswer}>回答を確定</button> : <div className={styles.feedback}>
          <h3 role="status">{result ? '正解です！' : '正解の組み合わせと異なります'}</h3>
          <p>正解：{activeQuestion.choices.flatMap((choice, index) => choice.isCorrect ? [`選択肢${index + 1}`] : []).join('、')}</p>
          <h4>選択肢ごとの説明</h4>{activeQuestion.choices.map((choice, index) => <div className={styles.explanation} key={choice.id}><strong>選択肢{index + 1}：{choice.isCorrect ? '正解' : '不正解'}</strong><p>{choice.explanation || '説明は登録されていません。'}</p></div>)}
          <h4>問題全体の説明</h4><p className={styles.prewrap}>{activeQuestion.explanation || '説明は登録されていません。'}</p>
          <div className={styles.actions}><button type="button" className="button-secondary" disabled={busy || unavailable} onClick={() => resetAnswer(activeQuestion)}>答え直す</button><button type="button" className="button-link" disabled={busy || unavailable || !answerQuestions.length} onClick={() => { const index = answerQuestions.findIndex(q => q.id === activeQuestion.id); resetAnswer(answerQuestions[(index + 1) % answerQuestions.length]); }}>次の問題</button></div>
        </div>}
      </> : <p>このカテゴリには問題がありません。登録ホームで問題を追加してください。</p>}
    </div> : <>
      <div className={styles.heading}><h2 ref={heading} tabIndex={-1}>問題の登録ホーム</h2><button type="button" className="button-link" disabled={busy || unavailable} onClick={create}>新しい問題</button></div>
      <div className={styles.categories}><h3>カテゴリから回答する</h3>{categories.length ? <ul>{categories.map(category => <li key={category}><button type="button" disabled={busy || unavailable} onClick={() => startAnswers(category)}>{category}<span>{questions.records.filter(q => q.category === category).length}問</span></button></li>)}</ul> : <p>問題を保存すると、ここから回答できます。</p>}</div>
      <div className={styles.workspace}><aside className={styles.list} aria-label="登録した問題">
        <label htmlFor="study-search">カテゴリ・問題文を検索</label><input id="study-search" type="search" value={query} onChange={event => setQuery(event.target.value)} disabled={busy || unavailable} />
        <label htmlFor="study-filter">カテゴリで絞り込み</label><select id="study-filter" value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)} disabled={busy || unavailable}><option value="">すべてのカテゴリ</option>{categories.map(category => <option key={category}>{category}</option>)}</select>
        <p>{visible.length}件の問題</p><ul>{visible.map(question => <li key={question.id}><button type="button" className={editor?.record.id === question.id ? styles.selected : ''} aria-current={editor?.record.id === question.id ? 'true' : undefined} disabled={busy || unavailable} onClick={() => edit(question)}><small>{question.category}</small><span>{question.prompt.slice(0, 100)}</span></button></li>)}</ul>{!unavailable && !visible.length && <p>{query || categoryFilter ? '条件に合う問題がありません。' : '「新しい問題」から登録できます。'}</p>}
      </aside><div className={styles.editor}>
        {editor ? <form onSubmit={save}>
          <div className={styles.heading}><h3>{editor.isNew ? '新しい問題を登録' : '問題を編集'}</h3><span>{conflict ? '内容を確認' : dirty || editor.isNew ? '未保存' : '保存済み'}</span></div>
          {conflict && <div className={styles.error} role="alert"><strong>ほかの画面で更新または削除されています。</strong><p>下書きは残しています。上書きせず、最新の内容を読み直してください。</p><button type="button" disabled={busy || unavailable} className="button-secondary" onClick={reloadEditor}>最新版を読み直す</button></div>}
          <fieldset className={styles.fields} disabled={busy || unavailable}>
            <label htmlFor="study-category">カテゴリ（必須・40文字まで）</label><input id="study-category" list="study-categories" value={editor.record.category} maxLength={40} onChange={event => patch({ category: event.target.value })} /><datalist id="study-categories">{categories.map(category => <option key={category} value={category} />)}</datalist>
            <label htmlFor="study-prompt">問題文（必須・5,000文字まで）</label><textarea id="study-prompt" rows={5} value={editor.record.prompt} maxLength={5000} onChange={event => patch({ prompt: event.target.value })} />
            <p>選択肢は4〜6件。正解を1件以上指定してください。複数選択できます。</p>
            {editor.record.choices.map((choice, index) => <fieldset key={choice.id} className={styles.choiceEditor}><legend>選択肢{index + 1}</legend>
              <label htmlFor={`study-choice-${choice.id}`}>内容（必須・1,000文字まで）</label><textarea id={`study-choice-${choice.id}`} rows={3} value={choice.text} maxLength={1000} onChange={event => patch({ choices: editor.record.choices.map(c => c.id === choice.id ? { ...c, text: event.target.value } : c) })} />
              <label className={styles.check}><input type="checkbox" checked={choice.isCorrect} onChange={event => patch({ choices: editor.record.choices.map(c => c.id === choice.id ? { ...c, isCorrect: event.target.checked } : c) })} />この選択肢を正解にする</label>
              <label htmlFor={`study-explain-${choice.id}`}>補足説明（3,000文字まで）</label><textarea id={`study-explain-${choice.id}`} rows={3} value={choice.explanation} maxLength={3000} onChange={event => patch({ choices: editor.record.choices.map(c => c.id === choice.id ? { ...c, explanation: event.target.value } : c) })} />
              <button type="button" className="button-secondary" disabled={editor.record.choices.length <= 4} onClick={() => patch({ choices: editor.record.choices.filter(c => c.id !== choice.id) })}>選択肢{index + 1}を削除</button>
            </fieldset>)}
            <button type="button" className="button-secondary" disabled={editor.record.choices.length >= 6} onClick={() => patch({ choices: [...editor.record.choices, { id: newId(), text: '', explanation: '', isCorrect: false }] })}>選択肢を追加</button>
            <label htmlFor="study-explanation">問題全体の説明（5,000文字まで）</label><textarea id="study-explanation" rows={5} value={editor.record.explanation} maxLength={5000} onChange={event => patch({ explanation: event.target.value })} />
            <div className={styles.actions}><button type="submit" className="button-link" disabled={!dirty || conflict}>問題を保存</button><button type="button" className="button-secondary" disabled={!dirty} onClick={reloadEditor}>変更を破棄</button><button type="button" className={styles.delete} disabled={conflict} onClick={remove}>{editor.isNew ? '下書きを破棄' : '問題を削除'}</button></div>
          </fieldset><p className={styles.hint}>自動保存は行いません。編集後は「問題を保存」を押してください。</p>
        </form> : <div className={styles.empty}><h3>学んだことを問題にして残しましょう</h3><p>一覧から編集する問題を選ぶか、「新しい問題」を押してください。</p></div>}
      </div></div>
    </>}
    <ToolBackup kind="study" disabled={busy || unavailable} beforeImport={discardAllowed} onImported={afterImport} onBusyChange={setBackupBusy} />
  </section>;
}

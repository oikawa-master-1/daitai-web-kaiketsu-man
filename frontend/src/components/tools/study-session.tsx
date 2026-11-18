'use client';

import { useRef, useState } from 'react';
import { gradeAnswer, selectStudyQuestions, type StudyQuestion } from '@/lib/study-utils';
import styles from './study-tool.module.css';

type Answer = { question: StudyQuestion; correct: boolean };
export function StudySession({ questions, reviewIds, busy, onResult, onActiveChange }: {
  questions: StudyQuestion[];
  reviewIds: string[];
  busy: boolean;
  onResult: (id: string, correct: boolean, review: boolean) => Promise<boolean>;
  onActiveChange: (active: boolean) => void;
}) {
  const [count, setCount] = useState<number | 'all'>(10);
  const [random, setRandom] = useState(true);
  const [review, setReview] = useState(false);
  const [session, setSession] = useState<StudyQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);
  const submitLock = useRef(false);
  const pool = review ? questions.filter(question => reviewIds.includes(question.id)) : questions;
  const active = session?.[answers.length - (result !== null ? 1 : 0)];
  const correct = answers.filter(answer => answer.correct).length;

  function start() {
    const next = selectStudyQuestions(pool, count, random);
    if (!next.length) { reset(); return; }
    setSession(next); setAnswers([]); setChosen([]); setResult(null); setFinished(false); setError('');
    onActiveChange(true);
  }
  async function submit() {
    if (!active || !chosen.length || result !== null || saving || busy || submitLock.current) return;
    if (!questions.some(question => question.id === active.id)) {
      setError('この問題は削除されています。カテゴリへ戻って問題を選び直してください。'); return;
    }
    submitLock.current = true;
    setSaving(true);
    try {
      const passed = gradeAnswer(active, chosen);
      if (!await onResult(active.id, passed, review)) { setError('復習対象を保存できませんでした。回答は残っています。再試行してください。'); return; }
      setAnswers(previous => [...previous, { question: active, correct: passed }]);
      setResult(passed); setError('');
    } finally { setSaving(false); submitLock.current = false; }
  }
  function reset() {
    setSession(null); setFinished(false); setError(''); onActiveChange(false);
  }
  if (!session) return (
    <div className={styles.sessionSetup}>
      <label htmlFor="study-session-count">出題数</label>
      <select id="study-session-count" value={count} onChange={event => setCount(event.target.value === 'all' ? 'all' : Number(event.target.value))}><option value={10}>10問</option><option value={20}>20問</option><option value="all">全問</option></select>
      <label htmlFor="study-session-order">出題順</label>
      <select id="study-session-order" value={random ? 'random' : 'ordered'} onChange={event => setRandom(event.target.value === 'random')}><option value="random">ランダム</option><option value="ordered">登録順</option></select>
      <label className={styles.check}><input type="checkbox" checked={review} onChange={event => setReview(event.target.checked)} />間違えた問題だけ復習する</label>
      <p>{review ? '復習対象' : '登録済み'} {pool.length}問</p>
      {!pool.length && <p>{review ? 'このカテゴリに復習対象の問題はありません。' : 'まだ問題が登録されていません。'}</p>}
      <button type="button" className="button-link" disabled={busy || !pool.length} onClick={start}>学習を開始</button>
    </div>
  );
  if (finished) return (
    <div className={styles.feedback}>
      <h3>演習結果</h3>
      <p>出題数 {answers.length}問 ・ 正解 {correct}問 ・ 不正解 {answers.length - correct}問</p>
      <p>正答率 {answers.length ? Math.round(correct / answers.length * 100) : 0}%</p>
      <h4>間違えた問題</h4>
      {answers.some(answer => !answer.correct) ? <ul>{answers.filter(answer => !answer.correct).map(answer => <li key={answer.question.id} className={styles.prewrap}>{answer.question.prompt}</li>)}</ul> : <p>すべて正解です。</p>}
      <div className={styles.actions}><button type="button" className="button-link" onClick={start}>もう一度挑戦する</button><button type="button" className="button-secondary" onClick={reset}>カテゴリへ戻る</button></div>
    </div>
  );
  if (!active) return null;
  const multiple = active.choices.filter(choice => choice.isCorrect).length > 1;
  return (
    <div className={styles.answer}>
      <div className={styles.heading}><p>問題 {answers.length + (result === null ? 1 : 0)} / {session.length}</p><button type="button" className="button-secondary" disabled={saving} onClick={() => { if (window.confirm('演習を終了してカテゴリへ戻りますか？')) reset(); }}>演習を終了</button></div>
      <progress aria-label="演習の進捗" max={session.length} value={answers.length} />
      <h3 className={styles.prompt}>{active.prompt}</h3>
      <fieldset className={styles.answerOptions} disabled={busy || saving || result !== null}>
        <legend>{multiple ? '正しい選択肢をすべて選んでください' : '正しい選択肢を1つ選んでください'}</legend>
        {active.choices.map((choice, index) => (
          <label key={choice.id} className={result === null ? styles.option : choice.isCorrect ? styles.correctOption : chosen.includes(choice.id) ? styles.wrongOption : styles.option}>
            <span className={styles.optionLine}><input type={multiple ? 'checkbox' : 'radio'} name="study-answer" checked={chosen.includes(choice.id)} onChange={event => setChosen(previous => multiple ? event.target.checked ? [...previous, choice.id] : previous.filter(id => id !== choice.id) : [choice.id])} /><strong>選択肢{index + 1}</strong></span>
            <span className={styles.prewrap}>{choice.text}</span>
          </label>
        ))}
      </fieldset>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {result === null ? <button type="button" className="button-link" disabled={busy || saving || !chosen.length} onClick={() => void submit()}>{saving ? '記録中…' : '回答を確定'}</button> : (
        <div className={styles.feedback}>
          <h3 role="status">{result ? '正解です！' : '不正解です'}</h3>
          <p>正解：{active.choices.flatMap((choice, index) => choice.isCorrect ? ['選択肢' + (index + 1)] : []).join('、')}</p>
          {active.choices.map((choice, index) => <div className={styles.explanation} key={choice.id}><strong>選択肢{index + 1} {choice.isCorrect ? '正解' : '不正解'}</strong><p>{choice.explanation || '説明は登録されていません。'}</p></div>)}
          <h4>解説</h4><p className={styles.prewrap}>{active.explanation || '解説は登録されていません。'}</p>
          <button type="button" className="button-link" onClick={() => {
            if (answers.length === session.length) { setFinished(true); onActiveChange(false); }
            else { setResult(null); setChosen([]); setError(''); }
          }}>{answers.length === session.length ? '結果を見る' : '次の問題へ'}</button>
        </div>
      )}
    </div>
  );
}

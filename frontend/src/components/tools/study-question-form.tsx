'use client';

import { useLayoutEffect, useRef, useState, type TextareaHTMLAttributes } from 'react';
import type { StudyQuestion } from '@/lib/study-utils';
import styles from './study-question-form.module.css';

type Props = {
  questions: StudyQuestion[];
  categories: string[];
  isNew: boolean;
  busy: boolean;
  error?: string;
  onChange: (questions: StudyQuestion[]) => void;
  onSave: () => void;
  onCancel: () => void;
};

type FieldErrors = Record<string, string>;

function AutoTextarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = ref.current;
    if (!field) return;
    const resize = () => {
      field.style.height = 'auto';
      field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`;
    };
    resize();
    let width = field.clientWidth;
    const observer = new ResizeObserver(() => {
      if (field.clientWidth === width) return;
      width = field.clientWidth;
      resize();
    });
    observer.observe(field);
    return () => observer.disconnect();
  }, [props.value]);
  return <textarea {...props} ref={ref} />;
}

function newQuestion(category: string): StudyQuestion {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(), category, prompt: '', explanation: '', createdAt: now, updatedAt: now,
    choices: Array.from({ length: 4 }, () => ({
      id: crypto.randomUUID(), text: '', isCorrect: false, explanation: '',
    })),
  };
}

function errorsFor(question: StudyQuestion, categories: string[], multiple: boolean): FieldErrors {
  const errors: FieldErrors = {};
  if (!categories.includes(question.category)) errors.category = '登録先カテゴリを選択してください。';
  if (!question.prompt.trim()) errors.prompt = '問題文を入力してください。';
  else if (question.prompt.length > 5000) errors.prompt = '問題文は5,000文字以内で入力してください。';
  if (question.choices.length < 2 || question.choices.length > 10) errors.choices = '選択肢は2〜10件にしてください。';
  const correct = question.choices.filter(choice => choice.isCorrect);
  if (correct.length === 0) errors.correct = '正解を指定してください。';
  else if (!multiple && correct.length !== 1) errors.correct = '正解は1件指定してください。';
  for (const choice of question.choices) {
    if (!choice.text.trim()) errors[choice.id] = '選択肢の内容を入力してください。';
    else if (choice.text.length > 1000) errors[choice.id] = '選択肢は1,000文字以内で入力してください。';
    if (choice.explanation.length > 3000) errors[`${choice.id}-explanation`] = '補足説明は3,000文字以内で入力してください。';
  }
  if (question.explanation.length > 5000) errors.explanation = '解説は5,000文字以内で入力してください。';
  return errors;
}

export function StudyQuestionForm({ questions, categories, isNew, busy, error, onChange, onSave, onCancel }: Props) {
  const [activeId, setActiveId] = useState(questions[0]?.id);
  const [attempted, setAttempted] = useState(false);
  // Existing multiple-answer questions retain their answer configuration while edited.
  const multipleQuestions = useRef(new Set(questions.filter(question => question.choices.filter(choice => choice.isCorrect).length > 1).map(question => question.id)));
  const active = questions.find(question => question.id === activeId) ?? questions[0];
  if (!active) return null;
  const activeIndex = questions.findIndex(question => question.id === active.id);
  const multiple = multipleQuestions.current.has(active.id);
  const allErrors = questions.map(question => errorsFor(question, categories, multipleQuestions.current.has(question.id)));
  const fieldErrors = attempted ? allErrors[activeIndex] : {};
  const prefix = `study-form-${active.id}`;

  function patch(value: Partial<StudyQuestion>) {
    onChange(questions.map(question => question.id === active.id ? { ...question, ...value } : question));
  }

  function fieldError(key: string) {
    return fieldErrors[key] ? <p id={`${prefix}-error-${key}`} className={styles.fieldError}>{fieldErrors[key]}</p> : null;
  }

  function invalidProps(key: string) {
    return {
      'aria-invalid': Boolean(fieldErrors[key]),
      'aria-describedby': fieldErrors[key] ? `${prefix}-error-${key}` : undefined,
    };
  }

  return (
    <form className={styles.form} noValidate onSubmit={event => {
      event.preventDefault();
      if (busy) return;
      setAttempted(true);
      const invalidIndex = allErrors.findIndex(errors => Object.keys(errors).length > 0);
      if (invalidIndex >= 0) {
        setActiveId(questions[invalidIndex].id);
        return;
      }
      onSave();
    }}>
      <div className={styles.heading}>
        <h3>{isNew ? '問題を追加' : '問題を編集'}</h3>
        <button type="button" className="button-secondary" disabled={busy} onClick={onCancel}>キャンセル</button>
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {attempted && allErrors.some(errors => Object.keys(errors).length > 0) && (
        <div role="alert" className={styles.error}>
          <p>入力内容を確認してください。</p>
          <ul>{allErrors.flatMap((errors, index) => Object.entries(errors).map(([key, message]) => (
            <li key={`${questions[index].id}-${key}`}>
              <button type="button" onClick={() => setActiveId(questions[index].id)}>問題{index + 1} — {message}</button>
            </li>
          )))}</ul>
        </div>
      )}
      {isNew && (
        <nav className={styles.questionNavigation} aria-label="入力中の問題">
          {questions.map((question, index) => (
            <button type="button" key={question.id} className={question.id === active.id ? styles.active : ''} aria-current={question.id === active.id ? 'true' : undefined} disabled={busy} onClick={() => setActiveId(question.id)}>問題{index + 1}</button>
          ))}
        </nav>
      )}
      <fieldset className={styles.fields} disabled={busy}>
        <legend className="sr-only">問題{activeIndex + 1}の入力</legend>
        <label htmlFor={`${prefix}-category`}>登録先カテゴリ</label>
        <select id={`${prefix}-category`} value={active.category} {...invalidProps('category')} onChange={event => patch({ category: event.target.value })}>
          {!categories.includes(active.category) && <option value={active.category}>カテゴリを選択</option>}
          {categories.map(category => <option key={category} value={category}>{category}</option>)}
        </select>
        {fieldError('category')}

        <label htmlFor={`${prefix}-prompt`}>問題文（必須・5,000文字まで）</label>
        <AutoTextarea id={`${prefix}-prompt`} rows={4} maxLength={5000} value={active.prompt} {...invalidProps('prompt')} onChange={event => patch({ prompt: event.target.value })} />
        {fieldError('prompt')}

        <div className={styles.choicesHeading}>
          <h4>選択肢</h4>
          <p>2〜10件。{multiple ? 'この問題は既存の複数正解に対応しています。' : '正解を1件選んでください。'}</p>
        </div>
        {fieldError('choices')}
        {fieldError('correct')}
        {active.choices.map((choice, index) => (
          <fieldset key={choice.id} className={styles.choice}>
            <legend>選択肢{index + 1}</legend>
            <div className={styles.choiceHeader}>
              <label className={styles.correct}>
                <input type={multiple ? 'checkbox' : 'radio'} name={`${prefix}-correct`} checked={choice.isCorrect} aria-invalid={Boolean(fieldErrors.correct)} onChange={event => {
                  const checked = event.currentTarget.checked;
                  patch({ choices: active.choices.map(item => ({
                    ...item, isCorrect: multiple ? (item.id === choice.id ? checked : item.isCorrect) : item.id === choice.id,
                  })) });
                }} />
                正解にする
              </label>
              <button type="button" className={styles.deleteButton} disabled={active.choices.length <= 2} onClick={() => patch({ choices: active.choices.filter(item => item.id !== choice.id) })}>選択肢{index + 1}を削除</button>
            </div>
            <label htmlFor={`${prefix}-${choice.id}`}>内容（必須・1,000文字まで）</label>
            <AutoTextarea id={`${prefix}-${choice.id}`} rows={2} maxLength={1000} value={choice.text} {...invalidProps(choice.id)} onChange={event => patch({ choices: active.choices.map(item => item.id === choice.id ? { ...item, text: event.target.value } : item) })} />
            {fieldError(choice.id)}
            <details open={choice.explanation ? true : undefined} className={styles.explanation}>
              <summary>選択肢の補足説明（任意）</summary>
              <label className="sr-only" htmlFor={`${prefix}-${choice.id}-explanation`}>選択肢{index + 1}の補足説明</label>
              <AutoTextarea id={`${prefix}-${choice.id}-explanation`} rows={2} maxLength={3000} value={choice.explanation} {...invalidProps(`${choice.id}-explanation`)} onChange={event => patch({ choices: active.choices.map(item => item.id === choice.id ? { ...item, explanation: event.target.value } : item) })} />
              {fieldError(`${choice.id}-explanation`)}
            </details>
          </fieldset>
        ))}
        <button type="button" className="button-secondary" disabled={active.choices.length >= 10} onClick={() => patch({ choices: [...active.choices, { id: crypto.randomUUID(), text: '', explanation: '', isCorrect: false }] })}>選択肢を追加</button>

        <label htmlFor={`${prefix}-explanation`}>解説（任意・5,000文字まで）</label>
        <AutoTextarea id={`${prefix}-explanation`} rows={3} maxLength={5000} value={active.explanation} {...invalidProps('explanation')} onChange={event => patch({ explanation: event.target.value })} />
        {fieldError('explanation')}

        {isNew && (
          <div className={styles.actions}>
            <button type="button" className="button-secondary" onClick={() => {
              const question = newQuestion(active.category);
              onChange([...questions, question]);
              setActiveId(question.id);
            }}>次の問題を追加</button>
            <button type="button" className={styles.deleteButton} disabled={questions.length <= 1} onClick={() => {
              const remaining = questions.filter(question => question.id !== active.id);
              setActiveId(remaining[Math.min(activeIndex, remaining.length - 1)].id);
              onChange(remaining);
            }}>入力中の問題を削除</button>
          </div>
        )}
        <div className={styles.actions}>
          <button type="submit" className="button-link">{busy ? '保存しています…' : '問題を保存'}</button>
          <button type="button" className="button-secondary" onClick={onCancel}>キャンセル</button>
        </div>
      </fieldset>
    </form>
  );
}

'use client';

import { useState, type FormEvent } from 'react';
import { createWorkQuest, MAX_QUEST_TASK_LENGTH, MAX_QUEST_TASKS, workQuestProgress, type QuestTask } from '@/lib/work-quest';
import styles from './work-quest-tool.module.css';

const EXAMPLES = ['見積もりを送る', 'テストを1本書く', '机の上を片づける'];

export function WorkQuestTool() {
  const [draft, setDraft] = useState(() => Array<string>(MAX_QUEST_TASKS).fill(''));
  const [tasks, setTasks] = useState<QuestTask[]>([]);
  const [error, setError] = useState('');
  const progress = workQuestProgress(tasks);
  const hasQuest = tasks.length > 0;

  function createQuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      const next = createWorkQuest(draft);
      if (next.length === tasks.length && next.every((task, index) => task.title === tasks[index].title)) return;
      setTasks(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '依頼書を作成できませんでした。');
    }
  }

  return (
    <section className={styles.tool} aria-label="今日の作業クエスト">
      <div className={styles.layout}>
        <form className={styles.form} onSubmit={createQuest}>
          <h2>今日の作業を決める</h2>
          <p>やることを1〜{MAX_QUEST_TASKS}件入力して、今日の依頼書を作ろう。</p>
          <div className={styles.fields}>
            {draft.map((title, index) => (
              <label key={index}>
                <span>作業 {index + 1}</span>
                <input type="text" value={title} maxLength={MAX_QUEST_TASK_LENGTH} placeholder={`例：${EXAMPLES[index]}`}
                  onChange={event => {
                    const value = event.currentTarget.value;
                    setDraft(current => current.map((previous, position) => position === index ? value : previous));
                    setError('');
                  }} />
              </label>
            ))}
          </div>
          <button type="submit" className="button-link">{hasQuest ? '依頼書を更新する' : '依頼書を作る'}</button>
          {hasQuest && <p>作業内容を変更して更新すると、完了チェックはリセットされます。</p>}
          {error && <p role="alert" className={styles.error}>{error}</p>}
        </form>

        <section className={styles.board} aria-labelledby="work-quest-board-title">
          <header className={styles.boardHeader}>
            <p>ダイブマンギルド</p>
            <h2 id="work-quest-board-title">本日の依頼書</h2>
          </header>
          {hasQuest ? (
            <>
              <ol className={styles.tasks}>
                {tasks.map((task, index) => (
                  <li key={index}>
                    <label className={task.completed ? styles.done : undefined}>
                      <input type="checkbox" checked={task.completed} onChange={event => {
                        const completed = event.currentTarget.checked;
                        setTasks(current => current.map((previous, position) => position === index ? { ...previous, completed } : previous));
                      }} />
                      <span>{task.title}</span>
                    </label>
                  </li>
                ))}
              </ol>
              <div className={styles.progress} role="status">
                <span>完了 {progress.completed} / {progress.total} 件</span>
                {progress.cleared && <strong className={styles.stamp}>クリア</strong>}
              </div>
            </>
          ) : <p className={styles.empty}>依頼書を作ると、ここに作業が並びます。</p>}
        </section>
      </div>
      <p className={styles.storage}>作業と進み具合はこの画面を開いている間だけ保持します。</p>
    </section>
  );
}

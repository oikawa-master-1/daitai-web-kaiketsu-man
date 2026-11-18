'use client';

import Image from 'next/image';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Icon } from '@/components/icons';
import {
  createQuestState, createQuestTask, parseQuestState, questProgress,
  MAX_QUEST_TASK_LENGTH, MAX_QUEST_TASKS, type QuestState, type QuestTask,
} from '@/lib/work-quest';
import styles from './work-quest-tool.module.css';

const STORAGE_KEY = 'web-kaiketsu.work-quest';
const EXAMPLES = ['見積もりを送る', 'テストを1本書く', '机の上を片づける'];

function QuestTextarea({ task, index, onChange }: {
  task: QuestTask;
  index: number;
  onChange: (title: string) => void;
}) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const fit = () => {
      input.style.height = 'auto';
      const borders = input.offsetHeight - input.clientHeight;
      input.style.height = `${input.scrollHeight + borders}px`;
    };
    fit();
    let width = input.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === input.clientWidth) return;
      width = input.clientWidth;
      fit();
    });
    observer.observe(input);
    return () => observer.disconnect();
  }, [task.title]);

  return (
    <textarea
      ref={inputRef}
      id={`quest-input-${task.id}`}
      className={styles.textarea}
      rows={2}
      maxLength={MAX_QUEST_TASK_LENGTH}
      value={task.title}
      placeholder={EXAMPLES[index] ? `例：${EXAMPLES[index]}` : undefined}
      onChange={event => onChange(event.currentTarget.value)}
    />
  );
}

export function WorkQuestTool() {
  const [quest, setQuest] = useState(createQuestState);
  const [ready, setReady] = useState(false);
  const [edited, setEdited] = useState(false);
  const [storageMessage, setStorageMessage] = useState('');
  const pendingFocus = useRef<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw !== null) {
        const restored = parseQuestState(raw);
        if (restored) setQuest(restored);
        else setStorageMessage('保存済みの依頼書を読み込めませんでした。変更すると新しい内容で保存します。');
      }
    } catch {
      setStorageMessage('このブラウザでは作業を自動保存できません。');
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready || !edited) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(quest));
      setStorageMessage('');
    } catch {
      setStorageMessage('自動保存できませんでした。このページを閉じると変更が失われる場合があります。');
    }
  }, [quest, ready, edited]);

  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    focusTask(pendingFocus.current);
    pendingFocus.current = null;
  }, [quest.tasks]);

  const tasks = quest.tasks.filter(task => task.title.trim());
  const progress = questProgress(quest.tasks);
  const canRemove = quest.tasks.length > 1;

  function updateQuest(update: (current: QuestState) => QuestState) {
    setEdited(true);
    setQuest(update);
  }

  function editTask(id: string, patch: Partial<Pick<QuestTask, 'title' | 'completed'>>) {
    updateQuest(current => ({
      ...current,
      tasks: current.tasks.map(task => task.id === id ? { ...task, ...patch } : task),
    }));
  }

  function focusTask(id: string) {
    document.getElementById(`quest-input-${id}`)?.focus();
  }

  function addTask() {
    if (quest.tasks.length >= MAX_QUEST_TASKS) return;
    const task = createQuestTask();
    pendingFocus.current = task.id;
    updateQuest(current => ({ ...current, tasks: [...current.tasks, task] }));
  }

  function removeTask(id: string) {
    if (!canRemove) return;
    const index = quest.tasks.findIndex(task => task.id === id);
    pendingFocus.current = (quest.tasks[index + 1] ?? quest.tasks[index - 1]).id;
    updateQuest(current => ({ ...current, tasks: current.tasks.filter(task => task.id !== id) }));
  }

  function createQuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (quest.created || !tasks.length) return;
    updateQuest(current => ({ ...current, created: true }));
  }

  return (
    <section className={styles.tool} aria-label="今日の作業クエスト">
      <div className={styles.layout}>
        <form className={styles.form} onSubmit={createQuest}>
          <h2>{quest.created ? '作業を編集' : '今日の作業を決める'}</h2>
          <p>最大{MAX_QUEST_TASKS}件、1件につき{MAX_QUEST_TASK_LENGTH.toLocaleString('ja-JP')}文字まで。</p>
          <fieldset disabled={!ready} className={styles.fields} aria-label="作業の入力">
            {quest.tasks.map((task, index) => (
              <div className={styles.field} key={task.id}>
                <div className={styles.fieldHeader}>
                  <label htmlFor={`quest-input-${task.id}`}>作業 {index + 1}</label>
                  <button type="button" className={styles.remove} disabled={!canRemove} aria-label={`作業 ${index + 1}を削除`} onClick={() => removeTask(task.id)}>削除</button>
                </div>
                <QuestTextarea task={task} index={index} onChange={title => editTask(task.id, { title })} />
              </div>
            ))}
            <div className={styles.inputActions}>
              <button type="button" className="button-secondary" disabled={quest.tasks.length >= MAX_QUEST_TASKS} onClick={addTask}>＋ 作業を追加</button>
              {!quest.created && <button type="submit" className="button-link" disabled={!tasks.length}>依頼書を作る</button>}
            </div>
          </fieldset>
        </form>

        <section className={styles.board} aria-labelledby="work-quest-board-title">
          <header className={styles.boardHeader}>
            <span className={styles.crest}><Icon name="jwt" size={27} /></span>
            <p>ダイブマンギルド</p>
            <h2 id="work-quest-board-title">本日の依頼書</h2>
            <span className={styles.seal} aria-hidden="true"><Icon name="work-quest" size={23} /></span>
          </header>
          {quest.created ? (
            <>
              <div className={styles.progress}>
                <div role="status">
                  <span>{progress.completed} / {progress.total} 件完了</span>
                  {' · '}
                  <span>達成率 {progress.percent}%</span>
                </div>
                <progress className={styles.progressTrack} aria-label="クエストの達成率" value={progress.completed} max={progress.total || 1} />
              </div>
              {tasks.length > 0 ? (
                <ol className={styles.tasks}>
                  {tasks.map((task, index) => (
                    <li key={task.id} className={`${styles.task} ${task.completed ? styles.done : ''}`}>
                      <label>
                        <input type="checkbox" checked={task.completed} onChange={event => editTask(task.id, { completed: event.currentTarget.checked })} />
                        <span className={styles.taskText}>{task.title}</span>
                      </label>
                      <div className={styles.taskActions}>
                        <button type="button" className="button-secondary" aria-label={`依頼書の作業 ${index + 1}を編集`} onClick={() => focusTask(task.id)}>編集</button>
                        <button type="button" className={styles.remove} disabled={!canRemove} aria-label={`依頼書の作業 ${index + 1}を削除`} onClick={() => removeTask(task.id)}>削除</button>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : <p className={styles.empty}>作業を入力すると、ここに表示されます。</p>}
              {progress.cleared && (
                <div className={styles.celebration}>
                  <Image src="/mascot/daibuman-quest-clear.png" alt="巻物を掲げる冒険者姿のダイブマン" width={108} height={108} />
                  <strong className={styles.stamp}>クエストクリア！ <span lang="en">QUEST CLEAR</span></strong>
                </div>
              )}
            </>
          ) : <p className={styles.empty}>「依頼書を作る」を押すと、ここに作業が並びます。</p>}
        </section>
      </div>
      <p className={styles.storage}>作業と進捗はこのブラウザに自動保存されます。</p>
      {storageMessage && <p role="status" className={styles.error}>{storageMessage}</p>}
    </section>
  );
}

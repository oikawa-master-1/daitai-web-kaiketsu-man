export const MAX_QUEST_TASKS = 3;
export const MAX_QUEST_TASK_LENGTH = 80;

export type QuestTask = { title: string; completed: boolean };

export function createWorkQuest(titles: readonly string[]): QuestTask[] {
  if (titles.length > MAX_QUEST_TASKS) {
    throw new RangeError(`作業は${MAX_QUEST_TASKS}件まで入力できます。`);
  }
  const tasks = titles.map(title => title.trim()).filter(Boolean);
  if (tasks.length === 0) throw new Error('作業を1つ以上入力してください。');
  if (tasks.some(title => title.length > MAX_QUEST_TASK_LENGTH)) {
    throw new RangeError(`作業名は1件につき${MAX_QUEST_TASK_LENGTH}文字まで入力できます。`);
  }
  return tasks.map(title => ({ title, completed: false }));
}

export function workQuestProgress(tasks: readonly QuestTask[]) {
  const completed = tasks.filter(task => task.completed).length;
  return { completed, total: tasks.length, cleared: tasks.length > 0 && completed === tasks.length };
}

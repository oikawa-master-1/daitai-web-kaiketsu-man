export const MAX_QUEST_TASKS = 20;
export const MAX_QUEST_TASK_LENGTH = 1000;

export type QuestTask = {
  id: string;
  title: string;
  completed: boolean;
  createdAt: string;
};

export type QuestState = { tasks: QuestTask[]; created: boolean };

export function createQuestTask(): QuestTask {
  const id = globalThis.crypto?.randomUUID?.() ?? `quest-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return { id, title: '', completed: false, createdAt: new Date().toISOString() };
}

export function createQuestState(): QuestState {
  const createdAt = new Date().toISOString();
  // The first three input labels keep their IDs across server rendering and hydration.
  const tasks = ['initial-1', 'initial-2', 'initial-3'].map(id => ({ id, title: '', completed: false, createdAt }));
  return { tasks, created: false };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 40) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}

export function parseQuestState(raw: string): QuestState | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || typeof value.created !== 'boolean' || !Array.isArray(value.tasks)
    || value.tasks.length < 1 || value.tasks.length > MAX_QUEST_TASKS) return null;

  const ids = new Set<string>();
  const tasks: QuestTask[] = [];
  for (const task of value.tasks) {
    if (!isRecord(task)) return null;
    const { id, title, completed, createdAt } = task;
    if (typeof id !== 'string' || !id.trim() || id.length > 120 || ids.has(id)
      || typeof title !== 'string' || title.length > MAX_QUEST_TASK_LENGTH
      || typeof completed !== 'boolean' || !isTimestamp(createdAt)) return null;
    ids.add(id);
    tasks.push({ id, title, completed, createdAt });
  }
  return { tasks, created: value.created };
}

export function questProgress(tasks: readonly QuestTask[]) {
  const registered = tasks.filter(task => task.title.trim());
  const total = registered.length;
  const completed = registered.filter(task => task.completed).length;
  return {
    completed,
    total,
    percent: total > 0 ? Math.round(completed / total * 100) : 0,
    cleared: total > 0 && completed === total,
  };
}

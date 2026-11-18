import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createQuestState,
  createQuestTask,
  MAX_QUEST_TASK_LENGTH,
  MAX_QUEST_TASKS,
  parseQuestState,
  questProgress,
} from '../src/lib/work-quest.ts';

test('初回は未作成で空の入力枠が3件あり、追加枠には異なるIDと作成日時が付く', () => {
  const initial = createQuestState();
  const added = createQuestTask();
  assert.equal(initial.created, false);
  assert.equal(initial.tasks.length, 3);
  assert.ok(initial.tasks.every(task => task.title === '' && !task.completed));
  assert.equal(new Set([...initial.tasks.map(task => task.id), added.id, createQuestTask().id]).size, 5);
  assert.deepEqual(parseQuestState(JSON.stringify(initial)), initial);
  assert.equal(new Date(added.createdAt).toISOString(), added.createdAt);
});

test('20件の順序・複数行の本文・完了状態・過去の作成日時をそのまま復元する', () => {
  const tasks = Array.from({ length: MAX_QUEST_TASKS }, (_, index) => ({
    id: `task-${index}`,
    title: index === 0 ? '  1行目\n2行目  ' : '作'.repeat(MAX_QUEST_TASK_LENGTH),
    completed: index % 2 === 0,
    createdAt: '2024-03-01T09:00:00.000Z',
  }));
  const state = { tasks: tasks.reverse(), created: true };
  assert.deepEqual(parseQuestState(JSON.stringify(state)), state);
  assert.deepEqual(parseQuestState(JSON.stringify({ ...state, tasks: [tasks[0]] })), { ...state, tasks: [tasks[0]] });
});

test('壊れたJSON・不正な件数や文字数・重複ID・不正な日付は復元しない', () => {
  const task = { ...createQuestTask(), title: '作業A' };
  const invalidStates = [
    null,
    [],
    { created: 'true', tasks: [task] },
    { created: true, tasks: [] },
    { created: true, tasks: Array.from({ length: MAX_QUEST_TASKS + 1 }, createQuestTask) },
    { created: true, tasks: [task, { ...task, title: '作業B' }] },
    { created: false, tasks: [{ ...task, id: ' ' }] },
    { created: true, tasks: [{ ...task, title: '作'.repeat(MAX_QUEST_TASK_LENGTH + 1) }] },
    { created: true, tasks: [{ ...task, completed: 1 }] },
    { created: true, tasks: [{ ...task, createdAt: '2024-02-30T09:00:00.000Z' }] },
  ];
  assert.equal(parseQuestState('{broken'), null);
  for (const state of invalidStates) assert.equal(parseQuestState(JSON.stringify(state)), null);
});

test('空欄を除いて進捗を計算し、未完了の作業を追加するとクリアを解除する', () => {
  const blank = Object.freeze({ ...createQuestTask(), title: ' \n ' });
  const one = Object.freeze({ ...createQuestTask(), title: '作業1', completed: true });
  const two = Object.freeze({ ...createQuestTask(), title: '作業2', completed: true });
  const three = Object.freeze({ ...createQuestTask(), title: '作業3\n続き', completed: true });
  const tasks = Object.freeze([one, blank, two, three]);
  assert.deepEqual(questProgress([blank]), { completed: 0, total: 0, percent: 0, cleared: false });
  assert.deepEqual(questProgress(tasks), { completed: 3, total: 3, percent: 100, cleared: true });
  assert.deepEqual(questProgress([one, blank, two, { ...three, completed: false }]), {
    completed: 2, total: 3, percent: 67, cleared: false,
  });
  assert.deepEqual(questProgress([...tasks, { ...createQuestTask(), title: '追加作業' }]), {
    completed: 3, total: 4, percent: 75, cleared: false,
  });
  assert.deepEqual(tasks, [one, blank, two, three]);
});
